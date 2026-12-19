# Stage 10E.0 — Emergency Submission Readiness and Integration Audit

**Audit date:** 2026-12-18 (UTC)
**Verdict:** **CONDITIONAL GO** for repository submission and a carefully scoped presentation; **NO-GO for claiming verified production deployment or end-to-end acceptance** until listed infrastructure and browser gates pass. No deployment, live AI call, database access, questionnaire publication/revocation, or production data access occurred.

## 1. Executive release verdict

The repository contains real, connected frontend, API, service, compiler and persistence implementations for all three proposed innovations. They are not just mock screens. However, code presence and passing unit/route tests do not demonstrate that the deployed provider, Supabase schema/permissions, public URL configuration or real browser journey work today.

The strongest known launch risks are:

1. **P0 — Accepted-response adaptive replacement is blocked by a revision mismatch.** `review()` accepts only a questionnaire whose scope revision matches the job, then Round 2 `br_review` always increments `jobs.scope_revision` on acceptance but does not update the questionnaire revision. Round 3 planner and `publishNext` both require the prior questionnaire revision to equal the current job revision. Therefore a normal accepted response makes the prior questionnaire stale and cannot unlock adaptive replacement. A reopened/dismissed response does not increment scope revision and can satisfy this check, but that is not equivalent to accepted-response follow-up. The repository's synthetic planner/publication tests construct accepted state with matching revisions and do not exercise the full persisted transition. This conflicts with the intended accepted-response adaptive journey. It cannot be safely repaired within this audit's backend/migration restrictions.
2. **P0 — Baseline history has a reported HTTP 500** at `GET /api/jobs/[id]/baselines`. This was not reproduced against an authorized database, so the root cause is unknown. Scope Version Intelligence must not be presented as runtime accepted until the safe read-only diagnostics identify the state and an authorized non-production retest passes.
3. **P0 — Production dependencies are unverified.** The repository has `.env.example`, not environment values; no Vercel environment or Supabase project was inspected. `APP_URL`, Supabase service credentials/schema, Auth redirect allowlist, rate-limit salt and Gemini key/model must be confirmed outside this audit.
4. **P1 — Gemini model compatibility is not established.** Source uses `@google/genai`, a configurable `GEMINI_MODEL`, multimodal inline image data and constrained JSON schema. Tests mock the provider. The README's model example is not provider acceptance evidence.
5. **P1 — D.3A dialog recovery is source/logic-test verified only.** The code now avoids a native `close()` from effect cleanup, but no browser click, focus, console, visibility or network capture was available.
6. **P1 — Source attribution is enforced in the main UI but not reasserted in the existing-source analysis service.** `SourcesTab` only enables selecting/analyzing client-attributed sources, but `src/lib/backend/compile.ts:loadExistingSource()` checks existence/revision and not `speaker`. This is a provenance-integrity limitation for a manually crafted authenticated request; do not describe the service as independently enforcing client attribution.

The audit did not change application behavior. Artifacts created: this report, `supabase-readonly-diagnostics.sql`, `deployment-checklist.md`, and `demo-acceptance.md`.

## 2. Repository state and method

- Branch `arena/f32e8f5e-briefready`, starting HEAD `89d642cc98ab15a46d718ca8b970ec1fb624b061`; remote branch was the same SHA. Starting worktree was clean.
- Recent history includes Stage 10D.3A (`89d642c`), D.4 (`62107ef`), D.3B (`94f89d1`), and Round 3 integration. Current branch includes D.4; this task did not add further D.4 implementation.
- `origin` is configured; no branch switch/rebase/reset/merge/deploy performed.
- Read the Round 3 specification, contract, acceptance gates, D.1/D.2/D.3/D.3A/D.3B reports, Stage 5/6/7/8/9/10A evidence, source, API/service/repository code, both migrations, `.env.example`, package scripts and ignore rules.
- Tool inspection: Node `v22.22.3`, npm `10.9.8`; no browser executable, Playwright, Puppeteer, or React Testing Library. No `.env.local` file was found in the top-level file list. `git ls-files` included `.env.example` only among environment patterns; no committed PEM or credentials filename matched. Secret values were not printed.
- A clean Next.js production build does not require a database or live model: admin client initialization is lazy in `src/lib/supabase/admin.ts`; therefore build success cannot prove environment readiness.

## 3. Three-innovation implementation matrix

| Innovation | Connected implementation | Availability / dependency | Verification classification |
|---|---|---|---|
| Conversation Intelligence | Screenshot input → browser validation/consent → authenticated extraction route → Gemini structured draft → edit/speaker attribution/attestation → atomic import → source library → explicit source analysis → requirements and compiler. Core files: `ConversationImport.tsx`, `conversation-image.ts`, `/api/jobs/[id]/conversation/extract`, `backend/conversation-extract.ts`, `ai/gemini.ts`, `/conversation/import`, `backend/conversation-import.ts`, `SourcesTab.tsx`, `backend/compile.ts`, `backend/analysis.ts`, `CompilerTab.tsx`. | AI paths require valid Gemini key/model, quota, network/runtime and working Supabase. Screenshot path is opt-in. Text source path also requires Gemini for analysis; source-save can succeed before analysis fails. | **Implemented and connected in source**; route/service/SDK-shape tests exist. **Live provider/runtime and browser journeys unverified.** Attribution UI guard is present; existing-source service attribution check is a limitation. |
| Adaptive Clarification | Canonical unresolved tests → `routeDecisions` → standard prepare/select/preview → canonical `publish` → token-hash-only persistence and transient URL → public token route/form → one submission → owner response impact preview → accept/reopen → canonical recompilation → server `getClarificationPlan` → explicit `publishNext`. Core files: `questions/model.ts`, `QuestionsTab.tsx`, `PrepareQuestionnaireDialog.tsx`, `ResponseReviewDrawer.tsx`, `QuestionnairePage.tsx`, `backend/questionnaires.ts`, `backend/review.ts`, `compiler/round3/clarification.ts`, `backend/clarification.ts`, `backend/repository.ts`, Round 2 and Round 3 SQL. | Standard preparation requires writable/non-stale project, no non-revoked questionnaire, and eligible questions. Adaptive replacement additionally needs current-scope current questionnaire, accepted/reopened response and candidates. **Accepted review increments scope while leaving the questionnaire on its old revision, so that accepted transition cannot pass planner/publication revision guards. A reopened/dismissed response at unchanged revision can.** Public links depend on configured `APP_URL`, Supabase read/submit access, IP salt/rate limit. | **Partially implemented / conditionally available.** Standard questionnaire and reopened-response replacement are connected in source. Accepted-response follow-up is blocked by the cross-revision lifecycle mismatch described below. Pure planner/service tests exist but use matching-revision fixtures. D.3A Strict Mode lifecycle fix source-traced and helper-tested. **No real UI/public browser or database publication journey verified.** |
| Scope Version Intelligence | Included requirements → `getBaselineEligibility` → explicit unresolved acknowledgement → server-built `SnapshotV1` → `br_create_baseline` atomic snapshot persistence → owner history list → same-ID amendment revision → compare API → stable ID diff → additions/modifications/removals, pending and test flags. Core files: `versions/model.ts`, `VersionsTab.tsx`, baseline API routes, `backend/baselines.ts`, repository baseline adapters, `baseline-diff.ts`, schema types, `202612180001_round3.sql`. | Requires both Round 2 base schema and Round 3 migration, table/function privileges, RLS/service-role assumptions and compatible deployed app. Supplied observation says history GET returns HTTP 500; cause is unknown. | **Implemented and connected in source**, test fixtures/service/logic and build exist. **Reported deployed/runtime failure unresolved; PostgreSQL, migration and RLS behavior not tested.** Treat as not demonstrable until diagnosis and retest. |

No flagship is classified “missing.” Version history is **implemented but currently reported failing at runtime**. None of the three end-to-end workflows is runtime-verified in this session.

## 4. Innovation 1 — Conversation Intelligence trace and blockers

### Execution path inspected

1. `ConversationImport.tsx` accepts JPEG/PNG, checks MIME/byte size through `validateConversationImage`, creates a local object URL and decodes image dimensions; checks max 4096 per edge and 12 million pixels via `validateConversationDimensions`. Consent is explicit before `extract()` reads bytes and sends `consent: true`.
2. `POST /api/jobs/[id]/conversation/extract` first verifies owner/job (`before`), bounds JSON to 2,900,000 bytes, rejects excessive base64 before schema parsing, and requires contract version/same Origin from the shared wrapper. `ExtractConversation` limits base64 to 2,796,204 characters and MIME to PNG/JPEG.
3. `extractConversationForJob` checks expected scope revision, parses state, uses the existing five-per-minute owner AI rate bucket, validates image header/dimensions server-side, calls `extractConversationDraft`, then reloads the job to reject a changed scope revision. No screenshot/transcript is persisted at extraction time.
4. `src/lib/ai/gemini.ts` calls `GoogleGenAI.models.generateContent` with inline image bytes, `responseMimeType: application/json`, a fixed `conversationSchema`, temperature 0.1, max 4096 tokens, disabled continuation and 20-second abort. Zod `TranscriptDraft` then applies application limits (1–12 segments, per-segment and combined text bounds, notices). Gemini model string and API key are runtime environment dependencies. Provider schema/runtime compatibility and the configured model's availability were **not** verified; provider tests mock the SDK call.
5. UI shows notices and editable segments; speaker can be client/freelancer/unknown. Editing resets attestation. Import requires a checked owner attestation and matching job/revision, 1–12 valid segments. `importReviewedConversation` assigns server UUIDs/time, marks source reviewed but preserves selected speaker, derives canonical tests, validates append-only source invariant and compilation, then calls `rpcApplyScope` exactly once with event `source_added`. It does not automatically mark requirements confirmed.
6. `SourcesTab` asks the owner to select a client-attributed source before the **Compile selected client source** action. Existing-source analysis saves/loads the source before external Gemini analysis; UI reports saved-source IDs on provider errors and supports retry where classified safe. Text path on a revision-zero project saves original source through `br_apply_scope` first, advances scope, then performs analysis against the saved revision; an AI failure does not undo saved text.
7. `applyExtraction` verifies source ID/text, exact quote matching and evidence candidates; model output becomes candidate requirements/unsupported data, not confirmed scope. `referenceCompiler` derives tests and diagnostics; user reviews in `CompilerTab`.

### Demonstration blockers / caveats

- **P1 provider:** no live API/model test; deployment must verify exact model, account/project access, quota, and Gemini JSON schema support with non-sensitive synthetic material. No live Gemini call is authorized or made.
- **P1 provenance edge:** UI blocks selecting non-client speakers, but `backend/compile.ts:loadExistingSource()` does not independently reject a stored source whose `speaker` is not `client`. Ordinary UI path enforces this; a direct authenticated request does not have the same independent guarantee. Do not claim server-level speaker enforcement. This requires a separately authorized implementation stage, not this audit.
- **P1 UI clarity:** Analyze selected source is disabled for no selected client source, no write permission, or non-retryable prior analysis; general copy says only explicitly selected client-attributed sources are compilable, but the button itself lacks a state-specific explanation. Compile controls are reachable, not disconnected; explanation could be more actionable.
- **P2 screenshot behavior:** browser validates by `Image` decode; server checks bounded headers/dimensions but explicitly does not fully decode/check image checksums. Expected bounded safeguard; not a visual defect.
- Existing original source may only be created once; imported/clarification sources remain separate and do not silently replace it. Imported source must be selected for later analysis. The button and source handoff exist in the real frontend.

## 5. Innovation 2 — Adaptive Clarification trace and safeguards

- `routeDecisions()` uses canonical `job.compile.nextQuestions` and `manualQuestions`, joins stable test IDs, filters inactive/resolved states, and defines client eligibility only when a canonical question exists and test is unresolved, non-freelancer-owned, with client wording. `QuestionsTab` computes standard `canPrepare` separately from planner `canPublishNext`.
- Standard preparation selector shown in D.3A enables only when project is writable/current, no non-revoked question exists, and eligible set is nonempty. `PrepareQuestionnaireDialog` lists eligible IDs, bounds selection to contract max 3, previews selected canonical wording/options, checks scope and open-questionnaire state, and only publishes following a separate explicit click.
- `backend/questionnaires.ts:publish()` rebuilds questions from canonical active tests and uses `assertPublication`; route `POST /api/jobs/[id]/questions` and SQL `br_publish` reject a currently non-revoked link. Token is generated randomly; only hash is stored; raw one-time URL is returned from configured `APP_URL` and held in transient UI component memory.
- Public form is `/q/[token]` and `/api/q/[token]` and does not require freelancer authentication; public handlers validate token format, hash it, apply IP/token limits, return redacted question fields (no test IDs/mappings/owner/source), accept one exact answer set, and call a single SQL RPC. This is **source verified, not browser tested**.
- Owner review uses existing Questions UI and server `review` service. Submitted state is not acceptance. Accept requires current questionnaire/revision and impact preview; server computes canonical result and SQL `br_review` increments scope revision, records response accepted and event in its transaction. Reopen records reviewed response state without applying canonical state. No auto-accept.
- `createClarificationPlan()` includes only canonical active unresolved client/shared tests, sorts through compiler `nextQuestions`, max 3. `canPublishNext` is true only with one current-scope non-revoked questionnaire, an `accepted`/`reopened` response, and candidates. `publishNext` rechecks all eligibility, reconstructs questions server-side, requires explicit `confirmReplace`, validates `APP_URL` before RPC and invokes one atomic `br_publish_next`; replacement retains prior history. No client-provided wording/options are trusted.
- D.3A corrected the discovered native dialog effect-cleanup close race in shared question Modal; no cleanup close now runs during Strict Mode replay. Automated tests exercise helper idempotence and standard/adaptive selector distinction; they do **not** prove real modal click/focus behavior.
- `APP_URL` is an important link blocker: `shareUrl()` uses `new URL(APP_URL)` and never request Host. Missing/wrong/localhost production value either blocks route checks or produces unusable/wrong-origin public links. Production value was not inspected.
- Stale project snapshots block writes via `useProject.canWrite`; standard dialog captures scope revision and cannot publish when moved; adaptive flow checks plan/job/selection identity and does a fresh plan+job read before its one-shot mutation. No valid path bypass was found in source.

## 6. Innovation 3 — Scope Version Intelligence and HTTP 500

### Source path

- `VersionsTab.tsx` lists history only when tab is active, job ready, not stale; shows errors and recovery instead of empty history. Baseline creation is enabled only after history loaded, at least one included feature/deliverable, no limit reached, project writable, and explicit acknowledgement when compiler/pending conditions remain.
- `backend/baselines.ts:createBaseline()` checks both expected revisions, canonical state/compiler, qualifying included requirement and acknowledgement; it builds `SnapshotV1` server-side. Repository validates snapshot/job/revision/canonical compile and calls `br_create_baseline` once. SQL locks job row and validates exact snapshot/revisions, uniqueness, cap 20, then inserts immutable snapshot. No retry after ambiguous response.
- Listing is `GET /api/jobs/[id]/baselines` → `listBaselines()` → owner-checked `loadOwnedJobRow()` → `admin.from('scope_baselines').select('*')...` → `baselineSummary()` validates snapshot. Compare owner-checks both baseline/job, validates snapshot, compares current revisions, then pure stable-ID diff. Requirement membership uses canonical `included()`; pending current is distinct; tests include activated/deactivated/resolved/reopened/decision/blocking/owner/dependency/question flags; potential scope expansion is only true for an added included requirement.
- `supabase/migrations/202612180001_round3.sql` exists in the repository and is explicitly additive. It creates `public.scope_baselines`, RLS enable, revokes all direct roles including `service_role`, grants only `SELECT, INSERT` to service role, defines `br_create_baseline(uuid,uuid,integer,integer,text,jsonb)` and `br_publish_next(uuid,uuid,integer,uuid,text,jsonb)` as `SECURITY INVOKER`, revokes execute from public/anon/authenticated and grants service role. It also creates two unique constraints and uses existing Round 2 `public.jobs` and `public.br_event`.
- Round 2 base migration `202612100001_contract.sql` defines `jobs`, `questionnaires`, `responses`, `events`, `rate_limits`, required service-only RPCs and RLS enabled with no direct client policies. The base migration says fresh Supabase project only, not over earlier prototype. Round 3 relies on that base (`jobs`, events, functions, roles).
- Typed schema `src/types/database.ts` includes `scope_baselines` and function definitions in this checkout. That proves codegen source is updated, not that the hosted DB has matching objects.

### Error assessment

The user-reported 500 is not reproducible from this checkout alone. No DB endpoint/access was used. The repository contains the correct migration file, so it is **not justified to assert migration absent**. `fromDbError()` only maps known app SQL codes, selected unique constraints and network errors; unknown PostgREST/Postgres codes become `INTERNAL` (HTTP 500). Thus a missing exposed table/schema cache, partial migration, `42501` privilege error, function/schema incompatibility, or an invalid persisted snapshot path are possible; exact cause remains unknown. `listOwnedBaselines()` can also throw if snapshot parsing rejects a returned row; that path maps unsupported state to typed 503, not necessarily this 500. Check server correlation logs (no sensitive values) and read-only metadata first.

### Safe read-only diagnostic artifact

`docs/round3/evidence/supabase-readonly-diagnostics.sql` checks migration ledger presence (if visible), table/column names, RLS enabled, key indexes/constraints, exact function signatures, policy metadata, role privileges and Round 2 auth/jobs prerequisites. It emits schema metadata only and never queries application rows, tokens, job content or secrets. It was **not executed**. The remediation branches A–D are in `deployment-checklist.md` and summarized below:

A. **Migration entirely missing:** stop baseline demo; confirm Round 2/base compatibility; apply reviewed Round 3 migration only via authorized DBA change process on a disposable clone first, then controlled production change window; verify diagnostics and list/create/compare smoke. Never hand-run reconstructed SQL or modify migration history.
B. **Partially applied:** compare each required object and exact function signature/grant against the migration; do not blindly rerun non-idempotent DDL. DBA prepares a reviewed forward-only repair migration/transaction; backup and validate on clone; record it through approved migration ledger procedure.
C. **Migration present, permissions incorrect:** compare `service_role` SELECT/INSERT on baselines, Round 2 service role table/RPC privileges, absence of anon/authenticated direct grants, RLS enabled and function execute ACLs. DBA applies least-privilege grant/revoke correction through reviewed forward migration; do not disable RLS or broaden public grants.
D. **Schema present but app assumptions incompatible:** inspect PostgREST schema cache, exact column types, snapshot JSON shape/version, expected deployment commit and generated DB types. Do not transform/truncate baseline data or make the app accept unknown states. Plan a reviewed forward-compatible migration or coordinated app release with backup/rollback plan; no compatibility workaround in this audit.

## 7. Critical frontend and runtime acceptance findings

| Concern | Current audit finding |
|---|---|
| Long Compile page / unused side space | Compiler ledger is long and largely single-column; source audit cannot establish actual viewport appearance. P1 visual/demo risk, not a functional reachability blocker. Avoid last-minute layout redesign. |
| Mobile navigation discoverability | D.4 added native dialog drawer and keyboard/focus affordances; not browser verified. P1 verification gap only. |
| Raw IDs in recommendations | D.3A now presents canonical question wording and puts IDs behind collapsed technical details, including adaptive preview. Source verified, browser appearance unverified. |
| Source analysis disabled reasons | Top text-input Analyze has associated help; source Analyze/Compile controls are disabled for eligibility but explanations are not fully state-specific. UI still allows the eligible path. P1 clarity risk. |
| Baseline history | Reported GET 500 remains unresolved. P0 if Version demo is required. |
| Questionnaire preparation | Strict Mode native dialog source race removed in D.3A; verify manually before recording. No known eligibility conflation remains in source. |
| Mobile overflow/accessibility | D.4 source changes exist, but no widths/zoom/keyboard/browser tests. Do not claim compliance. |

## 8. P0 submission blockers and P1 demonstration issues

### P0 (must resolve before claims of full product acceptance)

1. Diagnose and retest baseline history 500 on authorized non-production Supabase; verify Round 2 and Round 3 migrations, privileges and list history. If a live version showcase is required, do not record it until working.
2. Verify deployed environment configuration without exposing values: canonical `APP_URL`, Supabase URL/publishable/server keys, Auth callback allowlist, rate-limit salt, and DB schema. Current audit cannot confirm these exist.
3. Confirm Gemini API key/model/quota on a non-production deployment if claiming live AI-driven conversation extraction. If unavailable, use the clearly labeled fallback plan.
4. Run browser acceptance of D.3A open/select/preview/cancel and public form in separate unauthenticated context; no browser evidence currently.

### P1 (mitigate or disclose)

- Provider schema/model compatibility unverified, especially `responseSchema` + inlineData. Existing tests mock generation.
- Existing-source backend analysis lacks explicit `speaker === 'client'` check although UI enforces it.
- Disabled source compile explanations could be more precise; long Compile page/mobile nav appearance unverified.
- Runtime row data may be older/incompatible with `SnapshotV1`; diagnostic distinguishes this only after an authorized read-only infrastructure inspection.
- Potential mismatch between `.env.example` localhost `APP_URL` and production if copied unchanged.

## 9. Recommended time-critical order and dependencies

| Order | Estimate | Action / dependency |
|---|---:|---|
| 1 | 10–20 min | Use authorized DBA to run `supabase-readonly-diagnostics.sql` against intended non-production/target schema; inspect actual sanitized server error/correlation ID. No app data query. |
| 2 | 15–45 min | Depending on finding, route to migration/permissions/schema owner under the conditional A–D instructions; do not improvise direct SQL under deadline. If repair cannot be approved/tested, omit Scope Version runtime claim. |
| 3 | 10–20 min | Check Vercel environment variable presence/names only and Supabase Auth allowlist privately; verify `APP_URL` is exact production origin. No secrets in chat/screenshots. |
| 4 | 10–20 min | Local browser manual check: D.3A dialog and active baseline GET; test route/read-only operations first. Use synthetic disposable project only for writes. |
| 5 | 15–30 min | If approved, run one safe Gemini extraction with synthetic image/text and verify saved source, speaker corrections, compile result. If provider fails, switch to disclosed source-grounded manual fallback. |
| 6 | 20–40 min | Record only the verified portion of demo journey in `demo-acceptance.md`; if time or eligibility does not permit next-round or baseline path, explain the condition or use a shorter verified journey rather than stage fake output. |
| 7 | 10–20 min | Update slides/presentation with explicit “implemented vs runtime tested” distinctions and no unsupported claims. |

External DBA access, environment access and browser acceptance are dependencies; the repository cannot safely resolve them autonomously.

## 10. Submission decisions

| Deliverable | Decision | Basis |
|---|---|---|
| GitHub repository | **GO** | Documentation/audit package is ready for repository review; this is not a claim that all application capabilities work end-to-end. |
| Deployed application | **NO-GO for complete three-innovation acceptance** | The accepted-response adaptive lifecycle is blocked by revision guards, and baseline 500 is reported/unresolved. Deployment/configuration is unverified. Do not claim the complete feature set until P0s are corrected in an authorized follow-up and retested. |
| Demonstration recording | **CONDITIONAL GO** | Synthetic salon demonstration only in healthy disposable infrastructure. May show standard publish/review, but accepted-response adaptive follow-up is blocked; disclose it, use reopened-response path only as a clearly labeled workaround, or omit adaptive follow-up. Exclude Version Intelligence if baseline GET remains 500. No recording occurred. |
| Presentation claims | **CONDITIONAL GO** | May describe source-backed components with explicit limitation: accepted-response adaptive replacement is blocked and baseline 500 is unresolved. Do not claim runtime-verified provider, DB, public browser, baseline, WCAG or end-to-end results. |
| Overall submission | **CONDITIONAL GO for truthful repository/documentation submission; NO-GO for runtime-complete acceptance** | Full three-innovation functional acceptance requires authorized resolution of both P0s and infrastructure/browser verification. Do not present the adaptive workaround as full acceptance. |

## 11. Claims to avoid

Do not claim all three journeys are “live tested” or “production ready”; no such run occurred. Do not claim screenshot transcription always identifies speakers; it must be reviewed. Do not claim AI confirms scope or guarantees extraction output. Do not claim every client response is automatically applied or every accepted response permits another round. Do not describe a working baseline as client approval, legal sign-off or immutable contractual scope. Do not claim the reported baseline 500 is fixed, the Round 3 migration is deployed, or Vercel environment is correct without external confirmation. Do not claim WCAG conformance or responsive browser acceptance.

## 12. Verification status

Quality gates run on the unchanged application plus documentation-only audit artifacts:

- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `npm run check:contract` — PASS.
- `npm run test:contract` — PASS, 27 files / 189 tests.
- `node scripts/check-offline.cjs` — PASS; records syntax/invariant/SQL-name/route/RPC checks only, not PostgreSQL execution.
- `npm run build` — PASS; build does not require DB/Gemini env because server client is lazy.
- `git diff --check` — PASS.

Browser, external Supabase, Vercel, Gmail/Auth, public client, and provider runtime remain **NOT TESTED / BLOCKED BY ENVIRONMENT**. No release gate is promoted to runtime-verified by source/tests alone.

### Local Windows PowerShell acceptance procedure (use disposable infrastructure)

```powershell
Set-Location C:\path\to\BriefReady
 git status --short
 git rev-parse HEAD
 npm ci
```

Use an authorized **disposable** Supabase project whose schema has already been confirmed by the DBA. Configure `.env.local` using a secure editor/password manager; do not `Get-Content` or print its values. Confirm required variable names exist without displaying values:

```powershell
$required = @('NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','SUPABASE_SERVICE_ROLE_KEY','APP_URL','RATE_LIMIT_SALT','GEMINI_API_KEY','GEMINI_MODEL')
$present = (Get-ChildItem Env:).Name
$required | ForEach-Object { if ($_ -notin $present) { "Missing process env name: $_" } }
```

Next reads `.env.local` too; this snippet checks process environment names only, not their values or `.env.local`. Have the owner verify names/target project privately. Ensure `APP_URL` is `http://localhost:3000` for local mutation-origin checks, and that this exact callback origin is allowed in the disposable Supabase Auth configuration. Do not point local testing at production.

In terminal 1:

```powershell
npm run dev
```

In terminal 2:

```powershell
Start-Process 'http://localhost:3000'
```

In the browser, open DevTools (F12), Console and Network. Use a synthetic salon project and proceed through `demo-acceptance.md`. Check for request/response status and console exceptions without copying tokens, cookies, auth headers, source contents, or request bodies into evidence. If checking public link access, open the one-time disposable URL in a separate InPrivate/Incognito window by pasting it manually; do not place the token in a shell command or recording. Do not submit or publish unless explicitly authorized for the disposable demo. Stop the local server with Ctrl+C. Never attach an unredacted HAR; it can include credentials and one-time tokens.
