# Stage 10E.1A — Adaptive clarification lifecycle recovery

**Disposition: CONDITIONAL PASS.** The source/service correction, additive migration, automated regressions, documentation, and build gates are complete. PostgreSQL regression SQL is written but **not executed** because no isolated PostgreSQL instance/client was available. No Supabase project, browser, provider, or deployment was accessed. Do not describe this as production-verified until the migration and acceptance journey pass on a disposable database and browser.

## Root cause and reproduced transition

The Round 2 `br_review` function locks the owned job, verifies `p_expected_scope_revision`, requires the questionnaire to match the current job revision, applies the reviewed next state, increments `jobs.scope_revision`, marks the response accepted, and emits `response_accepted` through `br_event` in that same transaction. `br_event` reads the job after the increment and stores `responseId` in its payload plus the resulting `scope_revision` and owner actor.

The prior Round 3 planner, service, and `br_publish_next` all instead required `questionnaire.scope_revision = jobs.scope_revision`. The questionnaire correctly retains its original issuance revision, so after a real acceptance at R it remains R while the job and acceptance event are R+1. The Stage 10E.0 synthetic test rows set the questionnaire and accepted job to the same revision and therefore did not model the persisted acceptance transition. Existing source tracing confirms the mismatch independently; the SQL regression now exercises `br_publish` → `br_submit` → `br_review` → `br_publish_next` with the actual old/new revisions.

## Architecture selected

**Reuse authoritative existing provenance (Option A).** No new column or backfill is needed. The existing `response_accepted` audit event is emitted transactionally after the response acceptance and revision increment. It is append-only through the supported application RPC paths (not a database-enforced immutable table; service-role access remains trusted). It carries the response ID, job ID, owner actor identity and exact resulting scope revision. The additive migration changes only the body of the existing exact-signature `br_publish_next` function to require that event when continuing an accepted response. The planner and application service use the same predicate over events already loaded with the owned snapshot.

The questionnaire `scope_revision` remains its truthful issuance revision. The project revision is never rewritten to simulate acceptance. No new API fields, public contract version, database type, table, privilege, automatic publication, or client-supplied provenance was added.

| Lifecycle condition | Questionnaire issuance rev | Current job rev | Response | Required evidence/eligibility | Outcome |
|---|---:|---:|---|---|---|
| Just published | R | R | absent | no response; compiler may have candidates | no adaptive replacement |
| Client submitted | R | R | submitted | submission event is not acceptance | blocked |
| Accepted; no intervening scope mutation | R | R+1 | accepted | exact owner-authored `response_accepted` event for this response, job and R+1; compiler eligible candidates; current non-revoked questionnaire | eligible for explicit next-round review/publication |
| Accepted then another scope mutation | R | R+2 or later | accepted | acceptance event is at R+1, not current revision | blocked as stale |
| Accepted historical row without matching event | R | any | accepted | provenance missing, forged/mismatched, wrong actor, wrong response or wrong revision | blocked; no inference/backfill |
| Reopened/dismissed, unchanged scope | R | R | reopened | prior questionnaire remains current/non-revoked and compiler has candidates | existing behavior remains eligible |
| Reopened then scope changed | R | later | reopened | issuance revision no longer current | blocked |
| Revoked / foreign / wrong questionnaire | any | any | any | owner/job/current-link/response identity fails | blocked or generic NOT_FOUND |

Compiler candidates remain canonical active, unresolved, client/shared questions; max three selected and unique IDs. Eligibility does not publish automatically. The user must inspect the server-generated wording/options and confirm replacement.

### Before → after

```text
Before (broken):
questionnaire issued at R → response submitted → br_review accepts
  → job becomes R+1; questionnaire stays R; accepted event says R+1
  → planner/service/RPC require questionnaire R == job R+1 → denied

After:
questionnaire issued at R → response submitted → br_review accepts atomically
  → job becomes R+1; questionnaire stays R; response_accepted event binds
    (job, owner actor, responseId, resulting scopeRevision=R+1)
  → planner and service require the exact event at current revision
  → locked br_publish_next rechecks same event + response/questionnaire/job/owner
  → explicit confirmed replacement; new questionnaire issued at R+1

Intervening mutation after accept:
  event remains at R+1, job becomes R+2 → exact current-revision match fails → denied
```

## Safeguards, authorization, and concurrency

- `review()` still checks owner, response-to-questionnaire membership, submitted state, current questionnaire issuance revision, current response invariants, and compiler-derived response application. No review path accepts client-supplied resulting revision.
- Planner and service require the currently non-revoked questionnaire and response linked by its questionnaire ID. Accepted continuation requires owner actor, job ID, response ID and current scope revision all match the persisted event; questionnaire issuance must precede that result. Reopened continuation remains limited to the unchanged issuance revision.
- SQL locks the owned job first, checks a non-null expected revision via exact equality, then locks the specified same-job questionnaire and its stored response. For accepted state it requires the exact event; for reopened state it requires the original revision still current. It then validates token hash/question JSON and performs revoke + replacement insert + events in one transaction. Existing one-active-questionnaire unique index remains the final constraint.
- All relevant writes lock the job first. Review, scope mutation, revoke, submit, and replacement serialize on that row. A scope mutation winning first makes the old event stale; publication winning first is valid at its locked revision. Rollback leaves the previous questionnaire active if replacement insertion fails. Existing service one-shot/no-retry handling remains.
- No PUBLIC/anon/authenticated grant was added. The replacement function remains `SECURITY INVOKER`, `search_path=''`, same six-argument signature and `uuid` return type; execute stays service-role-only. RLS is unchanged.
- `loadOwnedSnapshot` coherence fingerprint now includes event identity/type/revision/actor/payload alongside job and questionnaire/response lifecycle state, preventing planner decisions from silently using an inconsistent acceptance-event read.

## Historical compatibility and migration

Historical accepted responses are not assigned invented provenance. If an old accepted response lacks an exact event at the current revision, it cannot unlock adaptive replacement. Preserve it in history. Safe recovery is to use the existing explicit owner revoke action for any lingering current link, then standard preparation/publication against the current scope; this is a new explicit questionnaire, not a claim that old acceptance unlocked adaptive follow-up. Reopened behavior at the original current revision remains supported.

New additive migration: `supabase/migrations/202612180002_adaptive_acceptance_provenance.sql`.

Prerequisites and order:

1. Verify the project already has the compatible Round 2 contract schema from `202612100001_contract.sql`; **never replay that fresh-project/base migration against an existing database**.
2. Verify Round 3 `202612180001_round3.sql` is completely installed, including `jobs`, `events`, `br_event`, `br_publish_next`, required RLS and service-role grants. If missing, use the authorized DBA migration workflow to apply it after disposable-clone rehearsal.
3. On a disposable clone, apply only `202612180002_adaptive_acceptance_provenance.sql`; inspect exact signature, `SECURITY INVOKER`, empty search path and ACLs. Run `supabase/tests/round3_persistence.sql` using its documented isolated PostgreSQL harness. Do not run this migration against production in this agent task.
4. For Round 2 only, perform steps 2 then 3. If Round 3 is already present, perform step 3 only. If partial/unknown, stop for catalog comparison and approved forward repair; never blindly rerun non-idempotent migrations or manually mark versions.
5. Deploy the app only after the DB is ready and verified. The existing pre-fix app remains schema-compatible after the additive migration: standard publication and same-revision reopen behavior remain; it simply cannot offer accepted continuation. Deploying the new app before the DB migration does not corrupt data, but its service would reach the old RPC body and accepted continuation would be rejected. Therefore database first, application second.

The new migration is forward-only for practical purposes. Rollback is an approved forward migration or application rollback; do not delete events, rewrite questionnaire revisions, drop objects, or alter migration history. Existing app versions do not rely on the new event-based path. No schema/data changes have been applied externally.

## Source-attribution integrity finding

The Round 3 specification and UI make existing-source analysis available only for explicitly selected client-attributed source text; the normal original source is stored as `speaker: client`. This is an established invariant, not an invented policy. `loadExistingSource()` now independently rejects any stored source whose speaker is not `client` before calling Gemini or applying scope. Existing owner/job lookup, expected revision, and parse/invariant checks remain. Regression tests cover valid client source, freelancer, unknown, foreign/nonexistent source ID, and stale expected revision. No extraction or attribution workflow was broadened.

## Regression and verification evidence

Added/updated regression coverage:

- Planner: real resulting revision is distinct from issuance revision; matching response-accepted event unlocks; current revision drift, missing event, wrong response, and wrong actor do not.
- Publication service: uses synthetic accepted state with issuance revision R and job/event revision R+1 (not an artificially matching revision); RPC call has current expected revision; wrong/missing event or stale revision blocks before RPC; reopened route remains supported; invalid IDs and response/current-link constraints stay enforced.
- Compiler service: existing client source passes; freelancer/unknown source, foreign/nonexistent source, and stale revision do not call Gemini or mutate.
- SQL integration test `supabase/tests/round3_persistence.sql`: now includes a `br_publish` → `br_submit` → actual `br_review` transition that asserts issuance revision is retained, acceptance event references the response at R+1, and `br_publish_next` produces a next questionnaire at R+1 while preserving response history. Another actual review then introduces an intervening scope revision and asserts replacement is rejected without revoking the old questionnaire. Existing SQL cases use reopened state where no accepted event is present.

Classification: Vitest checks are unit/pure-planner and mocked service/repository tests; they are **not database integration**. SQL cases are written for an isolated disposable PostgreSQL run but **not executed**. No live browser acceptance, Supabase migration application, provider call, or deployment occurred. No PostgreSQL CLI/container was available in this environment.

Commands run after final code/test edits:

- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `npm run check:contract` — PASS.
- `npm run test:contract` — PASS, 27 files / 195 tests.
- `node scripts/check-offline.cjs` — PASS: 18 TypeScript syntax transpiles, 34 invariant checks, 6 schema/RLS catalog-name checks, 17 route/document checks, 10 RPC parameter-name checks; PostgreSQL and runtime Zod are not executed.
- `npm run build` — PASS; all app routes compile.
- `git diff --check` — PASS at verification time.

The normal test run logs expected stderr from tests intentionally exercising schema/provider failures; the command exited 0. This does not affect pass status.

## Exact acceptance procedure after authorized database preparation

Local developer acceptance (only after an isolated local/disposable PostgreSQL database is provisioned and all migrations are applied through the approved runner; this session did not provision or reset a database):

```bash
npm ci
# Configure .env.local privately for the isolated disposable project; never print it.
# Run from an authenticated PostgreSQL superuser session via PG* env/password-file,
# not a connection URL argument that could appear in process listings:
psql -X -v ON_ERROR_STOP=1 -f supabase/tests/round3_persistence.sql
npm run dev
```

Then use a browser at `http://localhost:3000` with the disposable owner account and follow steps 4–8 below. Do not target production or attach unredacted HAR files. For Supabase, follow the approved migration runner process and the read-only diagnostics before the disposable SQL regression; never execute an ad-hoc SQL excerpt or use this procedure to mutate an external production project.

1. On a disposable Supabase project matching the installed R2/R3 schema, back up/record its disposable state and apply migration `202612180002_adaptive_acceptance_provenance.sql` after confirming its prerequisites. Use the repository's normal migration runner; do not execute copied fragments in production.
2. Run the read-only `docs/round3/evidence/supabase-readonly-diagnostics.sql`. Confirm migration ledger versions, exact `br_publish_next` signature/security/execute ACL and `br_publish_next_has_acceptance_provenance_guard = true`. Inspect only schema metadata.
3. Run `supabase/tests/round3_persistence.sql` in the disposable database as documented. Require transaction rollback/clean test state and all assertions pass. This SQL harness currently exercises persistence primitives and actual `br_review`/`br_publish_next`; it does not simulate browser/compiler selection logic.
4. Start the exact application commit against disposable Supabase and configured `APP_URL`; do not print secret values. Log in as test owner A. Create a synthetic project, derive eligible canonical questions, explicitly prepare/preview/publish questionnaire at R; open in a separate private client context, submit once, return as owner, inspect impact preview and explicitly accept.
5. Refresh the project. Confirm questionnaire still shows issuance revision R, job is R+1, accepted event exists for the response at R+1 (inspect only authorized metadata), and planner recommendations are from current compiler state. Select eligible follow-up questions, inspect preview, explicitly confirm publication. Confirm old link revoked, response/history retained and new questionnaire at R+1.
6. On a separate disposable run, accept then make a material scope change before publishing next. Confirm no adaptive replacement and old accepted response remains; do not try to force eligibility. Also verify missing/foreign questionnaire IDs return generic not-found/invalid-state responses, stale expected revision is rejected, reopened response works only at unchanged revision, and invalid/no eligible/duplicate IDs remain rejected.
7. Test no double publication with two simultaneous next-round requests and next-versus-revoke. Confirm at most one replacement commits, and a rejected/failed replacement leaves the prior active questionnaire unchanged. Save sanitized status/count evidence without URLs, tokens, cookies, auth headers, row content or secrets.
8. Repeat the real accepted path using the browser UI and public questionnaire in separate unauthenticated browser profile. Confirm no console/network 500, no fake fixtures, and no automatic publication. Provider verification is separate; this adaptive test can use a genuine source and eligible questions already in the disposable project, without an AI call if manually grounded UI operations are supported.

## Remaining release status

Conversation Intelligence source-attribution integrity is corrected at the backend boundary; live provider and browser behavior remain unverified. Adaptive Clarification is now consistent across planner, owner service, and SQL source, subject to migration installation and live SQL/browser validation. Scope Version Intelligence and its reported baseline-list 500 are outside this recovery and remain unresolved. Therefore overall release remains **CONDITIONAL PASS**, not production GO.
