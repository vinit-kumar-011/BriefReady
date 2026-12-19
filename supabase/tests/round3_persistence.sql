-- Disposable Supabase PostgreSQL integration test. Run as postgres after the full
-- historical migration chain, 202612180001_round3.sql, and 202612180002_adaptive_acceptance_provenance.sql; rolls back.
begin;
insert into auth.users(id, aud, role, email)
  values ('f1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'round3-stage2-test@example.invalid')
  on conflict (id) do nothing;
set local role service_role;
do $$
declare
  v_owner uuid := 'f1000000-0000-4000-8000-000000000001';
  v_job uuid := 'f2000000-0000-4000-8000-000000000001';
  v_q uuid := 'f3000000-0000-4000-8000-000000000001';
  v_q2 uuid := 'f3000000-0000-4000-8000-000000000002';
  v_baseline uuid;
  v_next uuid;
  v_snapshot jsonb;
  v_state jsonb;
  v_presentation jsonb;
  v_title text;
  v_revision integer;
  v_i integer;
begin
  if has_table_privilege('anon', 'public.scope_baselines', 'SELECT') or has_table_privilege('authenticated', 'public.scope_baselines', 'SELECT') then raise exception 'browser role has baseline read privilege'; end if;
  if has_table_privilege('service_role', 'public.scope_baselines', 'UPDATE') or has_table_privilege('service_role', 'public.scope_baselines', 'DELETE') then raise exception 'service role has baseline mutation privilege'; end if;
  if has_function_privilege('anon', 'public.br_create_baseline(uuid,uuid,integer,integer,text,jsonb)', 'EXECUTE') or has_function_privilege('authenticated', 'public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)', 'EXECUTE') then raise exception 'browser role has RPC execution privilege'; end if;
  insert into public.jobs(id, owner_id, title) values (v_job, v_owner, 'Disposable Stage 2 test');
  select state, presentation, title, scope_revision into v_state, v_presentation, v_title, v_revision
    from public.jobs where id = v_job;
  v_snapshot := jsonb_build_object('snapshotVersion', 1, 'jobId', v_job, 'title', v_title,
    'scopeRevision', v_revision, 'docRevision', 0, 'state', v_state,
    'presentation', v_presentation, 'compile', '{}'::jsonb);

  v_baseline := public.br_create_baseline(v_owner, v_job, 0, 0, 'Initial review', v_snapshot);
  if v_baseline is null then raise exception 'baseline create did not return id'; end if;
  if (select count(*) from public.scope_baselines where job_id = v_job and version = 1) <> 1 then raise exception 'baseline row missing'; end if;
  if (select scope_revision from public.jobs where id = v_job) <> 0 or (select doc_revision from public.jobs where id = v_job) <> 0 then raise exception 'baseline changed job revisions'; end if;

  begin
    perform public.br_create_baseline(v_owner, v_job, 0, 0, 'Duplicate revision', v_snapshot);
    raise exception 'duplicate baseline revision accepted';
  exception when others then
    if sqlerrm = 'duplicate baseline revision accepted' then raise; end if;
    if sqlerrm not in ('INVALID_STATE', 'duplicate key value violates unique constraint "scope_baselines_job_revisions_key"') then raise; end if;
  end;

  begin
    perform public.br_create_baseline(v_owner, v_job, 1, 0, 'Stale scope', v_snapshot);
    raise exception 'stale scope revision accepted';
  exception when others then
    if sqlerrm = 'stale scope revision accepted' then raise; end if;
    if sqlerrm <> 'REVISION_CONFLICT' then raise; end if;
  end;
  begin
    perform public.br_create_baseline(v_owner, v_job, 0, 1, 'Stale document', v_snapshot);
    raise exception 'stale doc revision accepted';
  exception when others then
    if sqlerrm = 'stale doc revision accepted' then raise; end if;
    if sqlerrm <> 'REVISION_CONFLICT' then raise; end if;
  end;
  begin
    perform public.br_create_baseline(v_owner, v_job, 0, 0, 'Mismatch', jsonb_set(v_snapshot, '{title}', '"another title"'::jsonb));
    raise exception 'snapshot mismatch accepted';
  exception when others then
    if sqlerrm = 'snapshot mismatch accepted' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;
  begin
    perform public.br_create_baseline(v_owner, v_job, 0, 0, 'Too large', jsonb_set(v_snapshot, '{compile}', jsonb_build_object('large', repeat('x', 1048577))));
    raise exception 'oversized snapshot accepted';
  exception when others then
    if sqlerrm = 'oversized snapshot accepted' then raise; end if;
    if sqlerrm <> 'VALIDATION_ERROR' then raise; end if;
  end;
  for v_i in 1..19 loop
    update public.jobs set doc_revision = v_i where id = v_job;
    v_snapshot := jsonb_set(v_snapshot, '{docRevision}', to_jsonb(v_i));
    perform public.br_create_baseline(v_owner, v_job, 0, v_i, 'Version ' || (v_i + 1), v_snapshot);
  end loop;
  if (select max(version) from public.scope_baselines where job_id = v_job) <> 20 then raise exception 'baseline versions not allocated monotonically'; end if;
  update public.jobs set doc_revision = 20 where id = v_job;
  v_snapshot := jsonb_set(v_snapshot, '{docRevision}', '20'::jsonb);
  begin
    perform public.br_create_baseline(v_owner, v_job, 0, 20, 'Limit', v_snapshot);
    raise exception 'baseline limit exceeded';
  exception when others then
    if sqlerrm = 'baseline limit exceeded' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;

  begin
    perform public.br_create_baseline('f1000000-0000-4000-8000-000000000002', v_job, 0, 0, 'Foreign owner', v_snapshot);
    raise exception 'foreign owner baseline accepted';
  exception when others then
    if sqlerrm = 'foreign owner baseline accepted' then raise; end if;
    if sqlerrm <> 'NOT_FOUND' then raise; end if;
  end;

  insert into public.questionnaires(id, job_id, token_hash, scope_revision, questions)
    values (v_q, v_job, repeat('a', 64), 0, '[{"id":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","testIds":["test"],"wording":"Confirm?","kind":"choice","options":[],"optionMappings":{}}]');
  insert into public.responses(questionnaire_id, answers, review_state, reviewed_at)
    values (v_q, '[{"questionId":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","optionId":"yes"}]', 'reopened', now());
  v_next := public.br_publish_next(v_owner, v_job, 0, v_q, repeat('b', 64),
    '[{"id":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","testIds":["test-2"],"wording":"Next?","kind":"choice","options":[]}]');
  if v_next is null then raise exception 'replacement did not return id'; end if;
  if (select revoked_at is null from public.questionnaires where id = v_q) then raise exception 'previous questionnaire not revoked'; end if;
  if (select count(*) from public.questionnaires where job_id = v_job and revoked_at is null) <> 1 then raise exception 'active questionnaire invariant broken'; end if;
  if (select scope_revision from public.jobs where id = v_job) <> 0 or (select doc_revision from public.jobs where id = v_job) <> 20 then raise exception 'publication changed a job revision'; end if;
  insert into public.responses(questionnaire_id, answers, review_state, reviewed_at)
    values (v_next, '[{"questionId":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","optionId":"yes"}]', 'reopened', now());

  -- A uniqueness failure after revocation must roll the revocation/event back.
  begin
    perform public.br_publish_next(v_owner, v_job, 0, v_next, repeat('a', 64),
      '[{"id":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","testIds":["test-3"],"wording":"Third?","kind":"choice","options":[]}]');
    raise exception 'duplicate token hash unexpectedly succeeded';
  exception when unique_violation then null;
  end;
  if (select revoked_at is not null from public.questionnaires where id = v_next) then raise exception 'failed replacement did not roll back revocation'; end if;
  if (select count(*) from public.questionnaires where job_id = v_job and revoked_at is null) <> 1 then raise exception 'rollback left invalid active count'; end if;

  update public.questionnaires set revoked_at = now() where id = v_next;
  insert into public.questionnaires(id, job_id, token_hash, scope_revision, questions)
    values (v_q2, v_job, repeat('c', 64), 0, '[{"id":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","testIds":["test"],"wording":"Confirm?","kind":"choice","options":[],"optionMappings":{}}]');
  begin
    perform public.br_publish_next(v_owner, v_job, 0, v_q2, repeat('d', 64),
      '[{"id":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd","testIds":["test-4"],"wording":"Next?","kind":"choice","options":[],"optionMappings":{}}]');
    raise exception 'unanswered questionnaire replaced';
  exception when others then
    if sqlerrm = 'unanswered questionnaire replaced' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;
  insert into public.responses(questionnaire_id, answers)
    values (v_q2, '[{"questionId":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","optionId":"yes"}]');
  begin
    perform public.br_publish_next(v_owner, v_job, 0, v_q2, repeat('e', 64),
      '[{"id":"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee","testIds":["test-5"],"wording":"Next?","kind":"choice","options":[],"optionMappings":{}}]');
    raise exception 'unreviewed questionnaire replaced';
  exception when others then
    if sqlerrm = 'unreviewed questionnaire replaced' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;
  update public.questionnaires set scope_revision = 1 where id = v_q2;
  begin
    perform public.br_publish_next(v_owner, v_job, 0, v_q2, repeat('g', 64),
      '[{"id":"gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg","testIds":["test-stale-round"],"wording":"Stale?","kind":"choice","options":[],"optionMappings":{}}]');
    raise exception 'stale previous questionnaire revision accepted';
  exception when others then
    if sqlerrm = 'stale previous questionnaire revision accepted' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;
  update public.questionnaires set scope_revision = 0 where id = v_q2;
  begin
    perform public.br_publish_next(v_owner, v_job, 1, v_q2, repeat('f', 64),
      '[{"id":"ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff","testIds":["test-6"],"wording":"Next?","kind":"choice","options":[],"optionMappings":{}}]');
    raise exception 'stale questionnaire replacement accepted';
  exception when others then
    if sqlerrm = 'stale questionnaire replacement accepted' then raise; end if;
    if sqlerrm <> 'REVISION_CONFLICT' then raise; end if;
  end;
end;
$$;
-- Real persisted accepted lifecycle: publish at R, submit, call br_review (which
-- atomically increments the job and emits response_accepted at R+1), then replace.
do $$
declare
  v_owner uuid := 'f1000000-0000-4000-8000-000000000001';
  v_job uuid := 'f2000000-0000-4000-8000-000000000002';
  v_q uuid;
  v_r uuid;
  v_next uuid;
  v_questions jsonb := '[{"id":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","testIds":["canonical-test"],"wording":"Choose?","kind":"choice","options":[{"id":"yes","label":"Yes"}],"optionMappings":{"yes":[]}}]';
  v_next_questions jsonb := '[{"id":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","testIds":["next-canonical-test"],"wording":"Next?","kind":"choice","options":[],"optionMappings":{}}]';
  v_state jsonb;
begin
  insert into public.jobs(id, owner_id, title) values (v_job, v_owner, 'Accepted lifecycle test');
  v_q := public.br_publish(v_owner, v_job, 0, repeat('h',64), v_questions);
  v_r := public.br_submit(repeat('h',64), '[{"questionId":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","optionId":"yes"}]');
  select state into v_state from public.jobs where id=v_job;
  perform public.br_review(v_owner, v_job, v_r, 0, 'accept', v_state, '[{"questionId":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","outcome":"applied"}]');
  if (select scope_revision from public.jobs where id=v_job) <> 1 then raise exception 'br_review did not advance revision'; end if;
  if (select scope_revision from public.questionnaires where id=v_q) <> 0 then raise exception 'questionnaire issuance revision was rewritten'; end if;
  if not exists(select 1 from public.events where job_id=v_job and type='response_accepted' and scope_revision=1 and payload->>'responseId'=v_r::text and actor_id=v_owner) then raise exception 'authoritative acceptance event missing'; end if;
  begin
    perform public.br_publish_next(v_owner, v_job, null, v_q, repeat('i',64), v_next_questions);
    raise exception 'null expected revision accepted';
  exception when others then
    if sqlerrm = 'null expected revision accepted' then raise; end if;
    if sqlerrm <> 'VALIDATION_ERROR' then raise; end if;
  end;
  if (select revoked_at from public.questionnaires where id=v_q) is not null then raise exception 'null-revision rejection partially revoked link'; end if;
  v_next := public.br_publish_next(v_owner, v_job, 1, v_q, repeat('i',64), v_next_questions);
  if (select revoked_at is null from public.questionnaires where id=v_q) then raise exception 'accepted prior questionnaire not replaced'; end if;
  if (select scope_revision from public.questionnaires where id=v_next) <> 1 then raise exception 'next publication not issued at current scope'; end if;
  if not exists(select 1 from public.responses where id=v_r and review_state='accepted') then raise exception 'accepted response history lost'; end if;
end;
$$;

-- Intervening revision invalidates otherwise genuine acceptance; rejected call is atomic.
do $$
declare
  v_owner uuid := 'f1000000-0000-4000-8000-000000000001';
  v_job uuid := 'f2000000-0000-4000-8000-000000000003';
  v_q uuid;
  v_r uuid;
  v_state jsonb;
begin
  insert into public.jobs(id, owner_id, title) values (v_job, v_owner, 'Stale acceptance test');
  v_q := public.br_publish(v_owner, v_job, 0, repeat('j',64), '[{"id":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","testIds":["canonical"],"wording":"Choose?","kind":"choice","options":[{"id":"yes","label":"Yes"}],"optionMappings":{"yes":[]}}]');
  v_r := public.br_submit(repeat('j',64), '[{"questionId":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","optionId":"yes"}]');
  select state into v_state from public.jobs where id=v_job;
  perform public.br_review(v_owner, v_job, v_r, 0, 'accept', v_state, '[{"questionId":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","outcome":"applied"}]');
  update public.jobs set scope_revision=scope_revision+1 where id=v_job;
  begin
    perform public.br_publish_next(v_owner, v_job, 2, v_q, repeat('k',64), '[{"id":"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd","testIds":["next"],"wording":"Next?","kind":"choice","options":[],"optionMappings":{}}]');
    raise exception 'intervening scope revision did not invalidate acceptance';
  exception when others then
    if sqlerrm = 'intervening scope revision did not invalidate acceptance' then raise; end if;
    if sqlerrm <> 'INVALID_STATE' then raise; end if;
  end;
  if (select revoked_at from public.questionnaires where id=v_q) is not null then raise exception 'rejected stale continuation partially revoked link'; end if;
end;
$$;

rollback;
