# Stage 5 — Adaptive Clarification backend evidence

**Status: conditional implementation pass.** Real deterministic planning, owner-only handlers and guided atomic replacement are implemented. PostgreSQL atomicity remains unverified until the Stage 2 migration/harness runs against an authorized disposable database. No production database was accessed or changed.

- Branch: `arena/f32e8f5e-briefready`
- Starting commit: `a8b9c75` (Stage 4 local commit)
- Round 3 contract version and schema shapes are unchanged.

## Operation inventory

| Operation | Route | Request → result | Status |
| --- | --- | --- | --- |
| `getClarificationPlan` | `GET /api/jobs/[id]/clarification` | `undefined` → `ClarificationPlan` (200) | Implemented, owner-authenticated, strict shared envelope, no-store |
| `publishNext` | `POST /api/jobs/[id]/questions/next` | `PublishNext` → `PublishResult` (201) | Implemented, owner-authenticated, same-origin JSON, strict shared envelope, no-store |

The registry now has **14 implemented operations** out of 17; the only three planned operations are `listBaselines`, `createBaseline`, and `compareBaseline`. Both routes use the existing `route()` wrapper, `X-BriefReady-Contract: 4.1.2`, route status/envelope schemas, bounded standard request body, auth, sanitized errors and generic 404 behavior for missing/foreign jobs.

## Planning and recommendation derivation

Pure logic lives in `src/lib/compiler/round3/clarification.ts` (`createClarificationPlan`). It performs no DB, HTTP, or provider work. The service in `src/lib/backend/clarification.ts` obtains the existing coherent owner snapshot (`loadOwnedSnapshot`), parses and semantically validates persisted state, builds the canonical DTO/compiler result, validates persisted question/response contracts, and passes rows/state to the pure planner.

Recommendation candidates originate from `referenceCompiler.deriveTests()` and existing `nextQuestions()`. This preserves canonical question wording, IDs, answer options, blocking/priority/order and the existing top-three selection. Eligibility remains the compiler's: active, unresolved, client/shared, with a client question. No extra candidates are invented; inactive, resolved, freelancer-owned or unsupported questions are excluded. `publishNext` independently derives current state and can accept up to three otherwise-eligible tests that are not in the top-three display recommendations.

Reason codes are drawn only from the existing `ReasonCode` schema. `blocking_decision` vs `open_decision` follows the canonical test's `blocking` flag. Booking-related codes require an active canonical booking test. `online_payment_selected` requires a resolved `booking.payment` decision whose option is exactly `online`; it is not inferred from another active payment test. `explicit_payment_requirement` requires a reviewed, confirmed, included canonical `payments` requirement. `booking_and_payment_active` requires booking plus an applicable online or explicit payment condition. `requirement_completion` is only used for a per-requirement `generic.done` test backed by an included feature/deliverable; scope-boundary codes are used for the corresponding unresolved canonical tests. Explanations are fixed, bounded and traceable to those state predicates; there are no readiness scores, arbitrary ranking, historical-causality claims, or AI-generated questions.

Round history is projected from committed questionnaire and response rows; no new table is introduced. Publications sort by normalized `created_at`, then questionnaire UUID ascending; their positive round numbers preserve revoked and answered rounds. `nextRoundNumber` is publication count + 1. Response state is the persisted state or null. The sole non-revoked questionnaire is current; multiple non-revoked rows are rejected as unsupported persisted state. `canPublishNext` is true only for a current-scope non-revoked questionnaire with an `accepted` or `reopened` response and at least one canonical unresolved client/shared candidate. Submitted and unanswered responses do not qualify.

## Guided publication and persistence

`publishNext` validates `confirmReplace`, obtains a coherent owned snapshot, checks expected revision, confirms the selected previous questionnaire belongs to the job and is its sole current non-revoked link, checks the link's scope revision and a terminal reviewed response (`accepted` or `reopened`), and parses the persisted question set. It recomputes the canonical compiler state, validates all selected IDs, reconstructs questions from `publishQuestion()` (through the shared `canonicalQuestionsForSelectedTests` helper), and calls `assertPublication`. Client-supplied wording/options are not accepted by the strict request schema.

The service uses existing `newToken()`, `hashToken()` and trusted `shareUrl()` (configured `APP_URL`, never request Host). URL configuration is checked before mutating; only the SHA-256 hash is passed to `rpcPublishNext`, never the token. The shared repository adapter invokes `br_publish_next` once and never retries. The SQL function holds the existing job-first lock, verifies owner/revision/questionnaire/response lifecycle, revokes the previous link and inserts the replacement plus both activity events in the same transaction. This update additionally checks previous questionnaire scope revision against the locked job. It retains previous questionnaire/response history and leaves scope/document revisions unchanged. If the RPC returns an ambiguous temporary/internal failure, or commits but the canonical follow-up read fails, the service reports a non-retryable temporary error and directs the user to refresh before any write; if the one-time URL was not received, use the existing explicit revoke-and-publish recovery workflow. It does not reconstruct or fabricate a token.

The DB function is an existing migration function, modified only to reject a stale previous-questionnaire revision under lock. The migration was **not executed** in this environment. Mocked tests verify the RPC mapping/call count, not transaction atomicity or rollback.

## Compiler dependency scenario exercised

Tests use the repository's synthetic `tests/bloom-salon.json` fixture and actual `referenceCompiler`/template functions, not invented template keys. The fixture represents reviewed included online booking plus an unresolved `booking.payment` question. Its accepted response selects `online`; canonical recompilation preserves the stable booking test ID/signature and resolved decision, while `payments.amount`, `payments.refund`, and `payments.failure` become active unresolved tests (the freelancer-owned provider test remains excluded from client recommendations). The planner gives relevant payment recommendations with the `online_payment_selected` reason. The mocked publication test reconstructs `payments.amount` as a canonical next question.

The contrasting test changes the canonical booking decision to `at_salon`; without a separate explicit payment requirement, payment tests deactivate. A separate explicit included `payments` requirement keeps payment tests applicable and supplies `explicit_payment_requirement`. This is local deterministic compiler evidence; the entire review → SQL accept → reload → next publication workflow was not executed against a live database.

## Automated verification

Stage 5 focused tests are pure planner/compiler tests (9), mocked publication-service/persistence tests (11), and mocked route/envelope tests (4). They do not represent live browser or PostgreSQL integration.

- `npm run lint`: passed, zero warnings/errors.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: passed, 17 files / 136 tests; preserves all 112 starting tests and adds 24 Stage 5 tests.
- `node scripts/check-offline.cjs`: passed — 18 TypeScript files syntax-transpiled, 34 invariant checks, six SQL table/column/RLS checks, 17 operation registry/document checks with three planned/no-handler assertions, and 10 RPC parameter checks. PostgreSQL and Zod runtime are explicitly not executed by this script.
- `npm run build`: passed; both new API routes appear as dynamic handlers.
- `npm audit --json`: passed, zero vulnerabilities across all severities.
- `npm audit --omit=dev --json`: passed, zero vulnerabilities across all severities.
- `git diff --check`: passed before commit; final post-commit checks recorded in the Stage 5A closeout below.

## Stage 5A repository recovery and closeout

The prior commit attempt timed out and did not complete: recovery confirmed HEAD remained `a8b9c7524cf9c94f93cca76995bb80b609794f49`, and no staged changes existed. The timeout cause was not established. On recovery, shell/Git access was responsive; no lingering Git process or `.git/index.lock` was present, the index was readable, commit signing was unset, and the only configured commit hook appends the repository's co-author trailer. Before reattempting a commit, a temporary backup was created outside the repository at `/tmp/briefready-stage5a-recovery` containing staged/unstaged patches, a status manifest, and a tar archive of new untracked Stage 5 files. The archive listing was checked. No environment files, credentials, dependency/build directories, or private data were included.

Final Stage 5A verification reran all required automated commands on the final implementation, including the timestamp ordering comparator: lint, app typecheck, contract typecheck, all 136 tests, offline checks, production build, and both audits passed. The production build includes `/api/jobs/[id]/clarification` and `/api/jobs/[id]/questions/next`. The previous timeout cause was not established. Recovery found no active Git process or index lock, an accessible index, unset commit signing, and the configured `commit-msg` trailer hook. A temporary backup was made at `/tmp/briefready-stage5a-recovery` (staged/unstaged patch files, status manifest, and an inspected archive of untracked Stage 5 files); it is outside the repository and was not committed. No live database, Gemini, or browser checks were performed.

### Confirmed local commit and repository integrity

- Recovery starting HEAD: `a8b9c7524cf9c94f93cca76995bb80b609794f49` on `arena/f32e8f5e-briefready`; no Stage 5 commit had completed.
- Confirmed Stage 5 implementation commit: `0d9e4e4f120bbd005d2bb278fb8f41b5878d3a8d` — `feat(round3): implement adaptive clarification backend` (15 intended files; 510 insertions, 14 deletions). It is reachable from the current branch and contains routes, service, planner, registry update, tests, SQL guard/harness, and lint-advisory correction. The evidence was then recorded in a separate documentation closeout commit.
- `git show --stat HEAD`: confirmed the intended 15-file scope. No secrets, environment files, build output, or dependency directories were included.
- `git diff --check` and `git diff --cached --check`: passed after the implementation commit; working tree was clean at that check.
- `supabase/migrations/202612100001_contract.sql` (historical Round 2 migration) is unchanged. Only the existing unapplied Round 3 migration `202612180001_round3.sql` received the previous-questionnaire scope check; it has not been applied to any database.

This recovery does not upgrade mocked SQL/repository evidence to live transaction verification. PostgreSQL migration, atomic rollback/concurrency, real two-round persistence, authenticated browser acceptance, and live Gemini remain release gates.

## Database, provider, browser and release gates

No authorized disposable PostgreSQL instance, `psql`/Supabase runtime or DB credentials were used. Fresh/populated migration application, SQL harness, transaction rollback, concurrent publish race, old/new public link behavior, response preservation and the full two-round DB workflow remain release gates. The current tests mock repository/RPC behavior and cannot prove these database properties. This stage makes no Gemini calls. No authenticated browser workflow was run. Stage 4 evidence remains authoritative for unverified browser accessibility/responsive/theme/provider work; its prior `<img>` advisory was removed by switching the local preview to unoptimized `next/image` with measured dimensions.

## Stage 6 frontend handoff

- Read the plan with `request('getClarificationPlan', { id: jobId }, undefined)`. It returns `{ scopeRevision, nextRoundNumber, rounds, currentQuestionnaireId, currentResponseState, canPublishNext, recommendations }` under the typed API client. Every recommendation has canonical `question`, matching `testId`, unique nonempty `reasonCodes`, bounded human explanation and `blocking`.
- Display recommendations in returned order; do not rerank or write compiler state. `rounds` are complete committed history, ascending round number; revoked rounds remain present, `responseState` is null until a response exists.
- Offer guided replacement only when current plan says `canPublishNext`, but treat this as display guidance only. Submit a fresh `publishNext` request with current `expectedScopeRevision`, `previousQuestionnaireId`, one-to-three explicitly selected `selectedTestIds`, and `confirmReplace: true`; the service independently revalidates every condition.
- On a successful `PublishResult`, display the returned one-time URL once. Do not log/store token URL or claim it can be recovered later. For `REVISION_CONFLICT`, refresh and review the plan. For invalid/terminal lifecycle errors, refresh and use normal review/revoke flows. For a temporary error after possible commit, refresh before any write; if the one-time link was lost, explicitly revoke the current link and publish again. Never retry publication automatically.

No Stage 6 frontend has been implemented in this stage.
