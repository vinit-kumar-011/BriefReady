# Stage 2 — Database and persistence foundation

## Status and provenance

- **Status: CONDITIONAL PASS — implementation is in place; disposable PostgreSQL execution remains a release gate.**
- Branch: `arena/f32e8f5e-briefready` (no branch switch, push or deploy).
- Starting commit: `6bb4bd3` (`feat(round3): establish additive shared contracts and validation`).
- Stage 2 commits: `af916da` migration/RPCs; `0e86da7` typed adapters/database types; `2026aab` repository/static/SQL test coverage; `d214ac0` run the SQL harness under `service_role`; documentation evidence commit follows.
- Existing Round 3 contract version remains `4.1.2`; all seven API operations remain planned. No handler, UI, provider integration, production DB write or contract change was introduced.
- All five Round 3 specification files and the Stage 1B evidence were read. Persistence followed `02-persistence.md`; observed SQL and TypeScript were used rather than assuming docs fully described the existing implementation.
- Migration inventory before this stage contained only `202612100001_contract.sql`. It remains byte-for-byte untouched. New additive migration is `supabase/migrations/202612180001_round3.sql`, later than the sole existing migration. It is wrapped in a transaction. No migration was applied to any database.
- `psql`, `supabase` CLI and Docker/Podman are not available in this workspace, and no authorized disposable database connection was supplied. Therefore no live PostgreSQL execution is claimed. Executable SQL integration tests are in `supabase/tests/round3_persistence.sql` for a disposable Supabase database after the migration chain.

## Observed existing architecture

The authoritative existing migration creates `jobs`, `questionnaires`, `responses`, `events` and `rate_limits`; enables RLS; revokes browser-role table privileges; and grants service-role access. Its owner mutation functions (`br_apply_scope`, `br_edit_presentation`, `br_publish`, `br_revoke`, `br_review`) use `SECURITY INVOKER`, empty `search_path`, explicit owner/job conditions and job-first `FOR UPDATE`. `br_event` stores typed history and copies current job revisions. `one_nonrevoked_questionnaire` is a partial unique index on `questionnaires(job_id) WHERE revoked_at IS NULL`. The existing questionnaire stores SHA-256 `token_hash`, publication `scope_revision`, and canonical question JSON; responses are unique per questionnaire and have `submitted`, `accepted`, or `reopened` states. Review accepts/reopens under the job lock; accepting can increment scope revision while reopening does not. Public reads resolve a hash, lock job before questionnaire, and do not return owner-only state. The backend uses a single lazily initialized service-role `admin` Supabase client; repository adapters explicitly filter owner IDs. Existing `fromDbError` maps exact application SQL exception codes to the standard `AppError` envelope.

The existing `br_apply_scope` replaces the job's validated canonical JSON state in one job-locked transaction, checks the expected scope revision, advances it exactly once for an actual change, and appends a compatible event. Database table checks alone are not canonical state validation; existing server code applies Zod, `parseState`, compiler and append-only invariants before it calls the RPC.

## Migration inventory and table

`scope_baselines` columns: UUID PK default `gen_random_uuid()`, `job_id` FK to `public.jobs(id)` with `ON DELETE CASCADE`, positive integer `version`, bounded/nonblank label (1–80 PostgreSQL characters), nonnegative scope/doc revisions, non-null JSONB snapshot, and timestamptz `created_at` default now. Constraints enforce JSON object, snapshot version 1 and serialized size no greater than 1,048,576 bytes. The exact byte measure is `octet_length(convert_to(snapshot::text, 'UTF8'))`: UTF-8 bytes of PostgreSQL's canonical `jsonb::text`, not client `JSON.stringify` bytes.

The table has unique `(job_id, version)` and unique `(job_id, scope_revision, doc_revision)` constraints. The former creates a B-tree that PostgreSQL can scan backwards for descending version history; no redundant history index was added. Reads additionally constrain `job_id` after an owner-filtered job lookup. The table stores `SnapshotV1` only: version, job/title/revisions, canonical state, presentation and compiler result. No token, image, credential, response history or event history is copied.

RLS is enabled with no browser policy. All privileges are revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`, followed only by `SELECT, INSERT` for `service_role`; the latter receives no baseline UPDATE/DELETE. FK cascade still preserves parent deletion behavior. There is no public storage bucket. As service role bypasses RLS, each adapter owner-checks the job first and SQL RPCs independently select the job by both `id` and `owner_id`. Function execution is revoked from browser roles and granted only to `service_role`.

## RPCs

Both use `SECURITY INVOKER SET search_path = ''`, fully qualified `public` objects, no dynamic SQL, exact argument-name metadata in `protocol.RPC`, explicit owner checks, and transaction-scoped atomicity. A routine failure raises one of the existing stable error codes; SQL detail is not returned publicly.

### `br_create_baseline`

Signature: `public.br_create_baseline(p_owner_id uuid, p_job_id uuid, p_expected_scope_revision integer, p_expected_doc_revision integer, p_label text, p_snapshot jsonb) RETURNS uuid`.

It locks the owned job first; missing/foreign jobs raise `NOT_FOUND`; either stale revision raises `REVISION_CONFLICT`. It verifies label validity, required SnapshotV1 fields and JSON types/version/size, compares snapshot job ID, title, scope/doc revisions, state and presentation to the locked row, and rejects mismatches. It counts the job's baselines (maximum 20), rejects duplicate revision pairs, allocates `max(version)+1` while holding the job lock, inserts and returns UUID. Job state, title, revisions, `updated_at`, compile timestamp, questionnaires and events are untouched. Unique constraints provide final race safety. No overwrite/update path exists.

The SQL cannot run TypeScript `assertState` or the BriefReady compiler. Trusted server code must construct and validate the snapshot, canonical compiler output, eligibility and acknowledgement before RPC use. The Stage 2 repository additionally parses `SnapshotV1`, validates state invariants and checks canonical compile equality. The future create-baseline service must enforce the feature/deliverable eligibility and acknowledgement policy before calling this adapter (Stage 7).

### `br_publish_next`

Signature: `public.br_publish_next(p_owner_id uuid, p_job_id uuid, p_expected_scope_revision integer, p_previous_questionnaire_id uuid, p_token_hash text, p_questions jsonb) RETURNS uuid`.

It locks owned job first, verifies scope revision, locks the supplied same-job questionnaire, requires it non-revoked, then locks its response and requires a present `accepted` or `reopened` terminal response. Missing/foreign questionnaire is `NOT_FOUND`; unanswered, submitted/unreviewed, revoked or otherwise ineligible state is `INVALID_STATE`. It checks lower-case 64-hex token hash and a 1–3 question JSON array with basic structure (unique SHA-256 question IDs, one string test identity, wording/kind/options and mappings shape). The server must still derive the exact `PublishedQuestion[]` from current state and verify canonical mappings with existing `assertPublication` (Stage 5); database structure is not canonical authorization.

Within the same transaction it revokes the previous row, records `questionnaire_revoked` through existing `br_event`, inserts the new questionnaire at the unchanged current scope revision, records `questionnaire_published`, and returns new UUID. Any error—including token-hash uniqueness or the partial active-link index—rolls all of that back, leaving old link and history intact. No scope/doc revisions are updated; no response/questionnaire rows are deleted; token plaintext is never accepted or persisted. Adapter never automatically retries an ambiguous RPC result. Existing unique active-link index is the final concurrency guard; all existing writer RPCs lock job before questionnaire/response, so concurrent review/revoke/next operations serialize on the same job row.

## Repository adapters and errors

Implemented in the existing server-only `src/lib/backend/repository.ts`, using the existing `admin` client and typed `Database`:

- `listOwnedBaselines(ownerId, jobId): Promise<BaselineSummary[]>`: verifies ownership, lists by `job_id`, orders version descending, validates stored SnapshotV1/state, maps to summary only.
- `getOwnedBaseline(ownerId, jobId, baselineId): Promise<BaselineSummary>`: owner + both baseline/job IDs; generic `NOT_FOUND` for missing/foreign; returns summary only.
- `loadOwnedBaselineForComparison(ownerId, jobId, baselineId)`: server-only internal lookup returning validated summary and SnapshotV1 for future comparison service; never an API DTO.
- `rpcCreateBaseline({ownerId, jobId, expectedScopeRevision, expectedDocRevision, label, snapshot}): Promise<BaselineSummary>`: validates SnapshotV1, IDs/revisions, UTF-8 JSON payload size, row match, `assertState`, canonical compiler result, forwards exact named RPC args, then reads/maps summary. No raw snapshot is returned to caller.
- `rpcPublishNext({ownerId, jobId, expectedScopeRevision, previousQuestionnaireId, tokenHash, questions}): Promise<string>`: validates token hash/question count, verifies owned job, forwards exact RPC args and maps database errors; no automatic retry.

Stored snapshots with unsupported/invalid version, mismatched identity/revisions or invalid state fail as `UNSUPPORTED_STATE`; malformed caller snapshots fail `VALIDATION_ERROR`; baseline unique conflicts map to `INVALID_STATE`; revision conflicts include current revisions only after owner-filtered lookup. Existing error envelope and code set remain unchanged. Internal read supports Stage 5 comparisons; do not pass full snapshot into a browser result.

## Database TypeScript types

`src/types/database.ts` now contains manually maintained `scope_baselines` Row/Insert/Update/foreign-key relationship types and exact Args/Returns for both RPCs. `src/lib/contracts/protocol.ts` adds table field and RPC parameter-name metadata for offline drift checks. These types were **not generated from a migrated database**: no local or disposable DB/tooling was available. Repository calls typecheck against them. No `any` or dependency change was introduced.

## Conversation import compatibility

No conversation table, object bucket, image persistence or mutation change was added. Existing `JobState.sources` is an unbounded array of strict `Source` records; each supports independent UUID, text (existing 10,000 character cap), `kind: clarification`, speaker (`client`, `freelancer`, `unknown`), review flag and timestamp. `assertAppendOnlySources` requires the prior source prefix and every field/ID unchanged. `assertState` validates source IDs, shape and evidence attribution. Existing `br_apply_scope` accepts one full next state, applies the entire append atomically under an owned-job lock and expected revision, increments scope revision once, and adds one compatible event. Thus Stage 3 can assign fresh server UUIDs/timestamps, append all reviewed segments in transcript order as clarification sources, run append-only/state/compiler checks, and make one `rpcApplyScope` call. A repeated stale import fails revision conflict rather than silently duplicating; no raw image bytes are needed. Existing original pasted-source flow remains unchanged.

## Requirement amendment persistence assessment

Stage 1B found stable-ID amendment is partially supported by `reviewRequirement` (existing object spread preserves UUID) but category amendment needs separate owner approval. Persistence requires **no additional DB structure** if approved: JobState JSON already supports updates to a requirement with the same ID, and `br_apply_scope` atomically writes any server-validated next state under owner + expected revision. No new table, column, migration or RPC is needed. The approval decision remains pending; this Stage 2 did not alter `PatchCommand`, command behavior or mutation contract. Stage 2 persistence work is independent and may proceed without it.

## Tests and verification

### Executed

- Mocked repository tests in `tests/round3-persistence.test.ts`: RPC names/arguments, owner/revision forwarding, snapshot validation, baseline mapping without snapshot exposure, deterministic ordering, invalid stored snapshot rejection, foreign job generic not-found, malformed/oversized publication rejection, no raw token forwarding, and database error mappings.
- Existing contract/schema tests preserved. `npm run test:contract`: **9 files, 86 tests passed** (previous 76 + 10 persistence tests).
- Offline checker: passed; now checks both migrations and table/RLS/column checks (6 tables), two new RPC parameter mappings (10 RPC signatures total), baseline constraints/size/version, RLS/privilege and function security/owner/lock conditions, DB types and all historical assertions. Seven API operations remain planned/no-handler.
- Static `git diff --check` / lint / TypeScript results recorded after final run below.

### Executable but not run

`supabase/tests/round3_persistence.sql` is a rollback-wrapped synthetic SQL integration test for application by an authorized disposable Supabase/Postgres owner after both migrations. It asserts grants, owner denial, create/version/duplicate/limit/snapshot/revision rules, immutable revision behavior, eligible atomic replacement, active-link invariant, rollback on unique token conflict, and rejection of unanswered/unreviewed/stale replacement. It inserts only synthetic records inside a transaction and rolls back. Because no PostgreSQL runtime or disposable DB was available, migration syntax/privilege behavior and transactional assertions were **not executed**. Fresh-chain application, populated Round 2 migration, RLS role queries, concurrency stress, and live public-form regression remain release gates. The script is a test definition, not evidence of a successful DB test.

## Remaining risks and handoffs

- Obtain an authorized disposable Supabase/PostgreSQL environment. Run the complete historical chain and new migration on both fresh and populated Round 2 fixtures; execute SQL test and concurrency/race cases; regenerate database types; inspect catalog grants/policies/indexes. Do not use production.
- Stage 3 consumes existing `Source`, `ImportConversation`, `TranscriptDraft`, `ImportedConversation`, `JobState.sources`, `assertAppendOnlySources`, `assertState`, compiler and `rpcApplyScope`. It must construct IDs/timestamps server-side and append the whole reviewed batch in one revision-checked call. No image persistence/provider behavior is implemented here.
- Stage 5 consumes `PublishNext`, canonical `PublishedQuestion[]`, existing `PublishResult`, and `rpcPublishNext`. Before RPC, require owner, explicit replacement confirmation, exact current compiler-derived selected tests, `assertPublication`, terminal reviewed response, revision and disclosure. Returned UUID alone is not enough to construct the one-time URL: generate raw token once in trusted service, persist only its SHA-256 hash, return URL only in the existing result, never log it and never retry ambiguous outcomes.
- Stage 7 consumes baseline input/result/snapshot contracts and the new baseline adapters. It must enforce baseline eligibility, unresolved acknowledgement, exact canonical compile, revision coherence, owner-safe list/get, limit and create; comparisons stay read-only and use internal validated snapshots. No diff algorithm or baseline API route exists yet.
- Stage 1B's proposed stable-ID category amendment still awaits owner approval and needs no persistence migration if approved.
- Existing smoke-backend and backend-gates scripts require configured disposable credentials and were not run; no live Supabase/auth/browser/provider check was performed.

## Final command results (actual)

- `npm run lint`: passed, zero errors and zero warnings.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: **9 files, 86 passed**; all previous 76 remain, plus 10 mocked persistence tests.
- `node scripts/check-offline.cjs`: passed — 8 TS syntax transpiles, 34 invariant assertions, 6 SQL table/column/RLS checks, 17 operation registry/document checks (7 planned/no-handler), and 10 RPC parameter/signature checks. It explicitly says PostgreSQL and Zod runtime are not executed.
- `npm run build`: passed; production compilation, type pass, static generation and current routes completed. No Stage 2 API routes were added.
- `npm audit --json`: passed; 0 total vulnerabilities (0 info, low, moderate, high and critical).
- `npm audit --omit=dev --json`: passed; 0 total vulnerabilities (all severities zero).
- `git diff --check`: passed.
- PostgreSQL migration/application and `supabase/tests/round3_persistence.sql`: **not run**; no psql/local Supabase/container or authorized disposable database available. No production DB was changed.
- Existing configured backend smoke/gate scripts: not run; disposable service credentials/environment unavailable.

This is a conditional implementation pass and not database verification or production readiness. Database test execution against fresh and populated disposable environments is an explicit handoff gate.
