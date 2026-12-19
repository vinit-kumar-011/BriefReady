# Round 3 persistence and security contract
Status: specification only; NOT an executed migration. Keep the existing 202612100001_contract.sql immutable.

## Additive migration
Proposed file supabase/migrations/202612180001_round3.sql (confirm migration order before implementation). Transactional. Only one new table and two new RPC functions. Existing jobs, questionnaires, responses, events, rate_limits and original RLS/RPC semantics remain unchanged. No backfill needed. Do not widen browser privileges.

Table public.scope_baselines:
- id uuid PK default gen_random_uuid()
- job_id uuid NOT NULL FK public.jobs(id) ON DELETE CASCADE
- version integer NOT NULL CHECK(version>0)
- label text NOT NULL CHECK(char_length(label) BETWEEN 1 AND 80)
- scope_revision integer NOT NULL CHECK>=0
- doc_revision integer NOT NULL CHECK>=0
- snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object' AND snapshot @> '{"snapshotVersion":1}')
- created_at timestamptz NOT NULL DEFAULT now()
- UNIQUE(job_id,version); UNIQUE(job_id,scope_revision,doc_revision); index job_id/version desc (unique index may suffice).
- Enable RLS, revoke ALL from PUBLIC/anon/authenticated; grant SELECT,INSERT to service_role (no UPDATE/DELETE from app role; job deletion cascade remains possible). No public storage bucket. App must verify owner even using service role. Store entire checked SnapshotV1 server-only; maximum serialized snapshot 1 MiB, reject with PAYLOAD_TOO_LARGE before capture; max 20/job checked under job lock. Snapshot is immutable, no restore/update/delete UX. No snapshot list reads exposing raw JSON or token info publicly. Private list maps validated snapshot to summary (project cap bounds read).

## RPC contract
Functions SECURITY INVOKER SET search_path='' with full schema qualification, revoke EXECUTE from PUBLIC,anon,authenticated; grant only service_role. All exceptions use existing AppError codes; no raw SQL in browser. Always lock job first; never acquire questionnaire/response lock in reverse order. New RPC adapter names/params registered exactly in protocol metadata and generated DB types.

### br_create_baseline
(p_owner_id uuid,p_job_id uuid,p_expected_scope_revision integer,p_expected_doc_revision integer,p_label text,p_snapshot jsonb) RETURNS uuid.
1. SELECT job WHERE id+owner FOR UPDATE; absent -> NOT_FOUND.
2. Compare scope & doc rev -> REVISION_CONFLICT on either mismatch.
3. Server is trusted only after parseState, assertState, canonical compile, baseline eligibility, acknowledgement, exact size checks and SnapshotV1 Zod parse. SQL additionally compare supplied snapshot jobId/title/scopeRevision/docRevision/state/presentation with locked row (jsonb equality, null-safe), valid version and size. Reject mismatch; do not trust browser snapshots. Ensure label and required fields valid; reject invalid.
4. Check 20 count limit and existing (scope,doc) duplicate -> INVALID_STATE. Compute next version from MAX(version)+1 in locked job; insert atomic; return id.
5. No changes to jobs scope_revision/doc_revision/updated_at or questionnaire validity. No Event union change required: dedicated baseline history is authoritative. Fetch by id + job scope and map summary. Lost response: list/refetch; no retry automatically.
List/compare always loadOwnedJobRow first and constrain baseline job_id; compare on coherent canonical current read with expected revisions. Check SnapshotV1 version + assertState(jobId,snapshot.state); unsupported -> UNSUPPORTED_STATE, never repair historical snapshot. Do not recompute historical verdict with possibly changed compiler.

### br_publish_next
(p_owner_id uuid,p_job_id uuid,p_expected_scope_revision integer,p_previous_questionnaire_id uuid,p_token_hash text,p_questions jsonb) RETURNS uuid.
1. Lock owned job; check revision.
2. Lock prior questionnaire by id+job; must be non-revoked; missing foreign -> NOT_FOUND, revoked -> INVALID_STATE.
3. Lock stored response for that prior questionnaire; require terminal state accepted or reopened, no submitted/unreviewed or missing response -> INVALID_STATE. Reopened continuation additionally requires original questionnaire scope revision still equals locked job revision. Accepted continuation requires `public.events` to contain the authoritative `response_accepted` event for this exact response ID, owner actor, same job and locked current scope revision, and questionnaire issuance revision older than the result. Do not infer acceptance from a numeric delta or frontend state. The event is emitted by `br_review` after incrementing the job inside that same acceptance transaction.
4. New token hash and new questions are server-generated: verify SQL type/length 1..3, token format. Backend validated selectedTestIds against exact current state and assertPublication before RPC; locked revision ensures freshness. SQL existing uniqueness invariant one_nonrevoked_questionnaire still holds. Do not use old publication scope revision as expected current revision: accept increments current scope.
5. Revoke prior + br_event(questionnaire_revoked) then insert new questionnaire at job scope revision + br_event(questionnaire_published) in same transaction. Either all commit or none. Preserve existing response history, no scope/doc revision change. No raw token stored or logged. Return new id, backend returns existing PublishResult.
6. If review/publish/revoke/submission concurrent: one winner under job lock, no two open links, no lost response and rollback restores previous link if insert fails. Map prior-revoke race to INVALID_STATE; uniqueness -> LINK_EXISTS. A lost response may have committed: refetch, if raw URL lost explicitly revoke and publish via existing flow; never auto-replay.

## Conversation data
No new image/attachment table or object bucket. Image is held only for request and AI processing; return draft to local UI; don't claim provider data is deleted, disclose provider processing. Only reviewed Source records persist, using existing br_apply_scope with append-only state and event. For empty job import as clarification sources; don't manufacture original attribution. Source review preserves order by stored array and IDs. A later manual original source path remains possible.
- If image extraction fails, no writes/revision increments; draft stays unsaved. Use existing owner limitAi, bounded JSON/MIME/pixel validation for extraction only.
- Import transaction appends all segments or none; assertState before/after; same compile invariant; material scope revision increments exactly once even for multiple messages; if a questionnaire was pending, old link is stale after import under current rules. Explicit warning before import. No silent automatic import/analysis.
- Existing public endpoints must not gain any access to transcript, baseline, reason codes, raw tokens or private state.

## Migration runbook
1. Pin baseline SHA; back up schema/data in authorized disposable test project; verify applied migration versions. Never execute base migration again on existing DB.
2. Apply additive migration in local/test environment with existing Round 2 schema; test fresh migration chain as well. Validate grants, RLS, lock ordering, seeded populated job round-trip and old RPC compatibility. Regenerate src/types/database.ts using test schema (no credentials committed).
3. Run Round 2 regression (all old gates), new R3 guards/concurrency tests. Inspect server logs for safe diagnostic codes only.
4. With R2 and R3 already verified, apply new forward migration `202612180002_adaptive_acceptance_provenance.sql` (exact existing function signature replacement only) to disposable clone first; run updated `supabase/tests/round3_persistence.sql`; verify installed migration/function/ACL metadata. Do not edit historical migrations or backfill accepted events. Historical accepted responses without exact event provenance remain non-eligible.
5. Deploy separate Vercel preview with test Supabase and Gemini keys only after DB migration; APP_URL must match deployment origin; run end-to-end and gate evidence. No main/prod DB application without authorized release. Existing app version remains compatible with the additive migration; newer app must not roll out before it because accepted continuation would be refused by the old RPC body. App rollback to Round 2 can leave additive table/functions unused; do not drop historical data or revert base migration. If staging must be discarded, use disposable environment only.
