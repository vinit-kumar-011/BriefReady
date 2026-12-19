-- Round 3 persistence: additive only. Snapshot size is measured as UTF-8 bytes of
-- PostgreSQL's canonical jsonb::text serialization (not client JSON.stringify bytes).
begin;

create table public.scope_baselines (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  version integer not null check (version > 0),
  label text not null check (char_length(label) between 1 and 80 and label ~ '[^[:space:]]'),
  scope_revision integer not null check (scope_revision >= 0),
  doc_revision integer not null check (doc_revision >= 0),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot @> '{"snapshotVersion":1}'::jsonb
    and octet_length(convert_to(snapshot::text, 'UTF8')) <= 1048576
  ),
  created_at timestamptz not null default now(),
  constraint scope_baselines_job_version_key unique (job_id, version),
  constraint scope_baselines_job_revisions_key unique (job_id, scope_revision, doc_revision)
);
alter table public.scope_baselines enable row level security;
revoke all on public.scope_baselines from public, anon, authenticated, service_role;
grant select, insert on public.scope_baselines to service_role;

create function public.br_create_baseline(
  p_owner_id uuid,
  p_job_id uuid,
  p_expected_scope_revision integer,
  p_expected_doc_revision integer,
  p_label text,
  p_snapshot jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  j public.jobs%rowtype;
  v_id uuid;
  v_version integer;
begin
  select * into j from public.jobs where id = p_job_id and owner_id = p_owner_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if j.scope_revision <> p_expected_scope_revision or j.doc_revision <> p_expected_doc_revision then
    raise exception 'REVISION_CONFLICT';
  end if;
  if p_label is null or char_length(p_label) not between 1 and 80 or p_label !~ '[^[:space:]]' then
    raise exception 'VALIDATION_ERROR';
  end if;
  if p_snapshot is null or jsonb_typeof(p_snapshot) is distinct from 'object'
    or not (p_snapshot ?& array['snapshotVersion','jobId','title','scopeRevision','docRevision','state','presentation','compile'])
    or p_snapshot->'snapshotVersion' is distinct from '1'::jsonb
    or jsonb_typeof(p_snapshot->'title') is distinct from 'string'
    or jsonb_typeof(p_snapshot->'state') is distinct from 'object'
    or jsonb_typeof(p_snapshot->'presentation') is distinct from 'object'
    or jsonb_typeof(p_snapshot->'compile') is distinct from 'object'
    or octet_length(convert_to(p_snapshot::text, 'UTF8')) > 1048576 then
    raise exception 'VALIDATION_ERROR';
  end if;
  if p_snapshot->>'jobId' is distinct from j.id::text
    or p_snapshot->>'title' is distinct from j.title
    or p_snapshot->'scopeRevision' is distinct from to_jsonb(j.scope_revision)
    or p_snapshot->'docRevision' is distinct from to_jsonb(j.doc_revision)
    or p_snapshot->'state' is distinct from j.state
    or p_snapshot->'presentation' is distinct from j.presentation then
    raise exception 'INVALID_STATE';
  end if;
  if (select count(*) from public.scope_baselines where job_id = j.id) >= 20 then
    raise exception 'INVALID_STATE';
  end if;
  if exists(select 1 from public.scope_baselines where job_id = j.id
      and scope_revision = j.scope_revision and doc_revision = j.doc_revision) then
    raise exception 'INVALID_STATE';
  end if;
  select coalesce(max(version), 0) + 1 into v_version from public.scope_baselines where job_id = j.id;
  insert into public.scope_baselines(job_id, version, label, scope_revision, doc_revision, snapshot)
    values (j.id, v_version, p_label, j.scope_revision, j.doc_revision, p_snapshot) returning id into v_id;
  return v_id;
end;
$$;

create function public.br_publish_next(
  p_owner_id uuid,
  p_job_id uuid,
  p_expected_scope_revision integer,
  p_previous_questionnaire_id uuid,
  p_token_hash text,
  p_questions jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  j public.jobs%rowtype;
  q public.questionnaires%rowtype;
  r public.responses%rowtype;
  v_id uuid;
begin
  select * into j from public.jobs where id = p_job_id and owner_id = p_owner_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if j.scope_revision <> p_expected_scope_revision then raise exception 'REVISION_CONFLICT'; end if;
  select * into q from public.questionnaires where id = p_previous_questionnaire_id and job_id = j.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if q.revoked_at is not null or q.scope_revision <> j.scope_revision then raise exception 'INVALID_STATE'; end if;
  select * into r from public.responses where questionnaire_id = q.id for update;
  if not found or r.review_state not in ('accepted', 'reopened') then raise exception 'INVALID_STATE'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$'
    or p_questions is null or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'VALIDATION_ERROR';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 3 then raise exception 'VALIDATION_ERROR'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_questions) as item(value)
    where jsonb_typeof(value) is distinct from 'object'
      or jsonb_typeof(value->'id') is distinct from 'string'
      or value->>'id' !~ '^[a-f0-9]{64}$'
      or jsonb_typeof(value->'testIds') is distinct from 'array'
      or case when jsonb_typeof(value->'testIds') = 'array' then jsonb_array_length(value->'testIds') <> 1 else true end
      or jsonb_typeof(value->'testIds'->0) is distinct from 'string'
      or jsonb_typeof(value->'wording') is distinct from 'string'
      or char_length(btrim(value->>'wording')) = 0 or char_length(value->>'wording') > 500
      or value->>'kind' is null or value->>'kind' not in ('choice', 'text')
      or jsonb_typeof(value->'options') is distinct from 'array'
      or case when jsonb_typeof(value->'options') = 'array' then jsonb_array_length(value->'options') > 8 else true end
      or jsonb_typeof(value->'optionMappings') is distinct from 'object'
  ) or (select count(distinct value->>'id') from jsonb_array_elements(p_questions) as item(value)) <> jsonb_array_length(p_questions)
    or (select count(distinct value->'testIds'->>0) from jsonb_array_elements(p_questions) as item(value)) <> jsonb_array_length(p_questions) then
    raise exception 'VALIDATION_ERROR';
  end if;
  -- The partial unique index is the final guard; all writes/events are in this transaction.
  update public.questionnaires set revoked_at = now() where id = q.id;
  perform public.br_event(j.id, p_owner_id, 'owner', 'questionnaire_revoked', 'Questionnaire revoked', jsonb_build_object('questionnaireId', q.id));
  insert into public.questionnaires(job_id, token_hash, scope_revision, questions)
    values (j.id, p_token_hash, j.scope_revision, p_questions) returning id into v_id;
  perform public.br_event(j.id, p_owner_id, 'owner', 'questionnaire_published', 'Questionnaire published', jsonb_build_object('questionnaireId', v_id));
  return v_id;
end;
$$;

revoke all on function public.br_create_baseline(uuid, uuid, integer, integer, text, jsonb) from public, anon, authenticated;
revoke all on function public.br_publish_next(uuid, uuid, integer, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.br_create_baseline(uuid, uuid, integer, integer, text, jsonb) to service_role;
grant execute on function public.br_publish_next(uuid, uuid, integer, uuid, text, jsonb) to service_role;
commit;
