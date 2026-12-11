-- BriefReady contract 4.1.2. Fresh Supabase project only; do NOT run over earlier 11-table prototype.
-- Draft migration: run and test on disposable database before shared deployment.
begin;
create table public.jobs (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 120),
 scope_revision integer not null default 0 check(scope_revision >= 0),
 doc_revision integer not null default 0 check(doc_revision >= 0),
 state jsonb not null default '{"version":1,"sources":[],"requirements":[],"tests":[],"unsupported":[]}'::jsonb check(jsonb_typeof(state)='object' and state @> '{"version":1}'::jsonb),
 presentation jsonb not null default '{"sectionOrder":["overview","confirmed","responsibilities","constraints","pending","exclusions","checklist","clientQuestions"]}'::jsonb check(jsonb_typeof(presentation)='object'),
 compiled_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index jobs_owner_idx on public.jobs(owner_id);
create table public.questionnaires (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id) on delete cascade,
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 scope_revision integer not null check(scope_revision>=0), questions jsonb not null check(jsonb_typeof(questions)='array' and jsonb_array_length(questions) between 1 and 3),
 revoked_at timestamptz, created_at timestamptz not null default now()
);
create index questionnaires_job_idx on public.questionnaires(job_id);
create unique index one_nonrevoked_questionnaire on public.questionnaires(job_id) where revoked_at is null;
create table public.responses (
 id uuid primary key default gen_random_uuid(), questionnaire_id uuid not null unique references public.questionnaires(id) on delete cascade,
 answers jsonb not null check(jsonb_typeof(answers)='array' and jsonb_array_length(answers) between 1 and 3),
 application_results jsonb not null default '[]'::jsonb check(jsonb_typeof(application_results)='array'),
 review_state text not null default 'submitted' check(review_state in ('submitted','accepted','reopened')),
 submitted_at timestamptz not null default now(), reviewed_at timestamptz,
 check ((review_state='submitted') = (reviewed_at is null))
);
create table public.events (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references public.jobs(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null, actor_kind text not null check(actor_kind in ('owner','link_respondent','system')),
 type text not null check(type in ('job_created','source_added','analysis_applied','scope_updated','document_updated','questionnaire_published','questionnaire_revoked','response_submitted','response_accepted','response_reopened')),
 summary text not null check(char_length(summary) between 1 and 500), payload jsonb not null default '{}'::jsonb,
 scope_revision integer not null check(scope_revision>=0), doc_revision integer not null check(doc_revision>=0), created_at timestamptz not null default now()
);
create index events_job_idx on public.events(job_id,created_at);
create table public.rate_limits (key text not null, window_start timestamptz not null, hits integer not null check(hits>0), primary key(key,window_start));

-- Server-only application data; all domain mutations happen through restricted server operations.
alter table public.jobs enable row level security;
alter table public.questionnaires enable row level security;
alter table public.responses enable row level security;
alter table public.events enable row level security;
alter table public.rate_limits enable row level security;
revoke all on public.jobs,public.questionnaires,public.responses,public.events,public.rate_limits from public,anon,authenticated;
-- No authenticated/anonymous app-table reads or writes. Auth SDK is separate.
grant all on public.jobs,public.questionnaires,public.responses,public.events,public.rate_limits to service_role;

-- All RPCs use invoker rights and are restricted to service_role below.
-- Server verifies user with Auth, validates Zod + compiler invariants, then passes server-derived values.
create function public.br_event(p_job_id uuid,p_actor_id uuid,p_actor_kind text,p_type text,p_summary text,p_payload jsonb) returns void
language sql security invoker set search_path='' as $$
 insert into public.events(job_id,actor_id,actor_kind,type,summary,payload,scope_revision,doc_revision)
 select id,p_actor_id,p_actor_kind,p_type,p_summary,p_payload,scope_revision,doc_revision from public.jobs where id=p_job_id;
$$;
create function public.br_create_job(p_owner_id uuid,p_job_id uuid,p_title text,p_initial_state jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
 insert into public.jobs(id,owner_id,title,state) values(p_job_id,p_owner_id,p_title,p_initial_state) returning id into v_id;
 perform public.br_event(v_id,p_owner_id,'owner','job_created','Job created','{}');
 return v_id;
end $$;
create function public.br_apply_scope(p_owner_id uuid,p_job_id uuid,p_expected_scope_revision integer,p_next_state jsonb,p_event_type text,p_summary text,p_compiled boolean) returns integer
language plpgsql security invoker set search_path='' as $$
declare j public.jobs%rowtype;
begin
 select * into j from public.jobs where id=p_job_id and owner_id=p_owner_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if j.scope_revision<>p_expected_scope_revision then raise exception 'REVISION_CONFLICT'; end if;
 if p_event_type not in ('source_added','analysis_applied','scope_updated') then raise exception 'VALIDATION_ERROR'; end if;
 -- Trusted server already verified immutable source prefix, evidence, decisions and next state.
 if p_next_state=j.state then return j.scope_revision; end if;
 update public.jobs set state=p_next_state,scope_revision=scope_revision+1,updated_at=now(),compiled_at=case when p_compiled then now() else compiled_at end where id=j.id;
 perform public.br_event(j.id,p_owner_id,'owner',p_event_type,p_summary,jsonb_build_object('previousScopeRevision',j.scope_revision));
 return j.scope_revision+1;
end $$;
create function public.br_edit_presentation(p_owner_id uuid,p_job_id uuid,p_expected_doc_revision integer,p_title text,p_presentation jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare j public.jobs%rowtype;
begin
 select * into j from public.jobs where id=p_job_id and owner_id=p_owner_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if j.doc_revision<>p_expected_doc_revision then raise exception 'REVISION_CONFLICT'; end if;
 update public.jobs set title=coalesce(p_title,title),presentation=p_presentation,doc_revision=doc_revision+1,updated_at=now() where id=j.id;
 perform public.br_event(j.id,p_owner_id,'owner','document_updated','Presentation updated','{}');
 return j.doc_revision+1;
end $$;
create function public.br_publish(p_owner_id uuid,p_job_id uuid,p_expected_scope_revision integer,p_token_hash text,p_questions jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare j public.jobs%rowtype; v_id uuid;
begin
 select * into j from public.jobs where id=p_job_id and owner_id=p_owner_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if j.scope_revision<>p_expected_scope_revision then raise exception 'REVISION_CONFLICT'; end if;
 if exists(select 1 from public.questionnaires where job_id=j.id and revoked_at is null) then raise exception 'LINK_EXISTS'; end if;
 -- Server constructs immutable PublishedQuestion[] from current active eligible tests, not client mappings.
 insert into public.questionnaires(job_id,token_hash,scope_revision,questions) values(j.id,p_token_hash,j.scope_revision,p_questions) returning id into v_id;
 perform public.br_event(j.id,p_owner_id,'owner','questionnaire_published','Questionnaire published',jsonb_build_object('questionnaireId',v_id));
 return v_id;
end $$;
create function public.br_revoke(p_owner_id uuid,p_job_id uuid,p_questionnaire_id uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare j public.jobs%rowtype; q public.questionnaires%rowtype;
begin
 select * into j from public.jobs where id=p_job_id and owner_id=p_owner_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 select * into q from public.questionnaires where id=p_questionnaire_id and job_id=j.id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if q.revoked_at is not null then return; end if;
 update public.questionnaires set revoked_at=now() where id=q.id;
 perform public.br_event(j.id,p_owner_id,'owner','questionnaire_revoked','Questionnaire revoked',jsonb_build_object('questionnaireId',q.id));
end $$;
create function public.br_submit(p_token_hash text,p_answers jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare v_job_id uuid; q public.questionnaires%rowtype; a jsonb; question jsonb; v_id uuid; v_option text; v_text text;
begin
 select job_id into v_job_id from public.questionnaires where token_hash=p_token_hash;
 if not found then raise exception 'NOT_FOUND'; end if;
 perform 1 from public.jobs where id=v_job_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 select * into q from public.questionnaires where token_hash=p_token_hash and job_id=v_job_id for update;
 if not found or q.revoked_at is not null then raise exception 'NOT_FOUND'; end if;
 if exists(select 1 from public.responses where questionnaire_id=q.id) then raise exception 'ALREADY_SUBMITTED'; end if;
 if jsonb_typeof(p_answers) is distinct from 'array' then raise exception 'VALIDATION_ERROR'; end if;
 if jsonb_array_length(p_answers)<>jsonb_array_length(q.questions) or (select count(distinct x->>'questionId') from jsonb_array_elements(p_answers) x)<>jsonb_array_length(q.questions) then raise exception 'VALIDATION_ERROR'; end if;
 for a in select value from jsonb_array_elements(p_answers) loop
  select value into question from jsonb_array_elements(q.questions) where value->>'id'=a->>'questionId';
  if not found then raise exception 'VALIDATION_ERROR'; end if;
  v_option:=a->>'optionId'; v_text:=a->>'text';
  if question->>'kind'='choice' then
   if v_option is null or not exists(select 1 from jsonb_array_elements(question->'options') x where x->>'id'=v_option) then raise exception 'VALIDATION_ERROR'; end if;
   if v_option='other' then
    if v_text is null or char_length(btrim(v_text))=0 or char_length(v_text)>1000 then raise exception 'VALIDATION_ERROR'; end if;
   elsif v_text is not null then raise exception 'VALIDATION_ERROR'; end if;
  elsif question->>'kind'='text' then
   if v_option is not null or v_text is null or char_length(btrim(v_text))=0 or char_length(v_text)>1000 then raise exception 'VALIDATION_ERROR'; end if;
  else raise exception 'VALIDATION_ERROR'; end if;
 end loop;
 -- Stale submissions may be retained; acceptance uses strict publication revision matching.
 insert into public.responses(questionnaire_id,answers) values(q.id,p_answers) returning id into v_id;
 perform public.br_event(v_job_id,null,'link_respondent','response_submitted','Client response received',jsonb_build_object('responseId',v_id));
 return v_id;
end $$;
create function public.br_review(p_owner_id uuid,p_job_id uuid,p_response_id uuid,p_expected_scope_revision integer,p_action text,p_next_state jsonb,p_application_results jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare j public.jobs%rowtype; q public.questionnaires%rowtype; r public.responses%rowtype; v_q_id uuid;
begin
 select * into j from public.jobs where id=p_job_id and owner_id=p_owner_id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if j.scope_revision<>p_expected_scope_revision then raise exception 'REVISION_CONFLICT'; end if;
 select questionnaire_id into v_q_id from public.responses where id=p_response_id;
 if not found then raise exception 'NOT_FOUND'; end if;
 select * into q from public.questionnaires where id=v_q_id and job_id=j.id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 select * into r from public.responses where id=p_response_id and questionnaire_id=q.id for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if r.review_state<>'submitted' then raise exception 'INVALID_STATE'; end if;
 if jsonb_typeof(p_application_results) is distinct from 'array' or jsonb_array_length(p_application_results)<>jsonb_array_length(r.answers) then raise exception 'VALIDATION_ERROR'; end if;
 if p_action='reopen' then
  update public.responses set review_state='reopened',reviewed_at=now(),application_results=p_application_results where id=r.id;
  perform public.br_event(j.id,p_owner_id,'owner','response_reopened','Response reopened',jsonb_build_object('responseId',r.id));
  return j.scope_revision;
 elsif p_action='accept' then
  if q.revoked_at is not null or q.scope_revision<>j.scope_revision then raise exception 'STALE_RESPONSE'; end if;
  if p_next_state is null then raise exception 'VALIDATION_ERROR'; end if;
  -- Next state computed by trusted compiler from stored answers and server-owned mappings; never supplied by browser.
  update public.jobs set state=p_next_state,scope_revision=scope_revision+1,compiled_at=now(),updated_at=now() where id=j.id;
  update public.responses set review_state='accepted',reviewed_at=now(),application_results=p_application_results where id=r.id;
  perform public.br_event(j.id,p_owner_id,'owner','response_accepted','Response reviewed and scope recompiled',jsonb_build_object('responseId',r.id));
  return j.scope_revision+1;
 else raise exception 'VALIDATION_ERROR'; end if;
end $$;
create function public.br_rate_limit(p_key text,p_limit integer) returns boolean
language plpgsql security invoker set search_path='' as $$
declare v_hits integer;
begin
 if p_limit<1 or p_limit>1000 then raise exception 'VALIDATION_ERROR'; end if;
 insert into public.rate_limits as rl(key,window_start,hits) values(p_key,date_trunc('minute',now()),1)
 on conflict(key,window_start) do update set hits=rl.hits+1 returning hits into v_hits;
 return v_hits<=p_limit;
end $$;
-- No default PUBLIC execute for newly created functions. Explicit signatures avoid touching unrelated functions.
do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('br_event','br_create_job','br_apply_scope','br_edit_presentation','br_publish','br_revoke','br_submit','br_review','br_rate_limit') loop
 execute format('revoke execute on function %s from public, anon, authenticated',f);
 execute format('grant execute on function %s to service_role',f);
 end loop;
end $$;
commit;
