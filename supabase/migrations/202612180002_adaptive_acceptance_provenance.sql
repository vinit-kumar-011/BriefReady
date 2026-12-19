-- Stage 10E.1A: accepted-response continuation backed by the existing transactional event record.
-- Additive forward migration; requires Round 2 contract plus Round 3 migration 202612180001.
-- Does not rewrite questionnaires or backfill historical accepted responses.
begin;

create or replace function public.br_publish_next(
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
  if p_expected_scope_revision is null or p_expected_scope_revision < 0 then raise exception 'VALIDATION_ERROR'; end if;
  select * into j from public.jobs where id = p_job_id and owner_id = p_owner_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if j.scope_revision <> p_expected_scope_revision then raise exception 'REVISION_CONFLICT'; end if;
  select * into q from public.questionnaires where id = p_previous_questionnaire_id and job_id = j.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if q.revoked_at is not null then raise exception 'INVALID_STATE'; end if;
  select * into r from public.responses where questionnaire_id = q.id for update;
  if not found or r.review_state not in ('accepted', 'reopened') then raise exception 'INVALID_STATE'; end if;
  -- Reopened preserves existing semantics: it never advances scope and must remain at issuance revision.
  -- Accepted continuation requires the exact response_accepted audit event at the current revision.
  if r.review_state = 'reopened' then
    if q.scope_revision <> j.scope_revision then raise exception 'INVALID_STATE'; end if;
  elsif q.scope_revision >= j.scope_revision or not exists (
    select 1 from public.events e
    where e.job_id = j.id and e.actor_id = p_owner_id and e.actor_kind = 'owner'
      and e.type = 'response_accepted' and e.scope_revision = j.scope_revision
      and e.payload->>'responseId' = r.id::text
  ) then
    raise exception 'INVALID_STATE';
  end if;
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

-- Exact existing signature; SECURITY INVOKER, empty search_path and return type are retained.
revoke all on function public.br_publish_next(uuid, uuid, integer, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.br_publish_next(uuid, uuid, integer, uuid, text, jsonb) to service_role;
commit;
