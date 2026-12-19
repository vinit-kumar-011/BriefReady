# Stage 10D.3B — Workflow Remediation Evidence

Starting commit: `00131ba4a7bf0b28295b21c3f7e90a0d91c484d8` on `arena/f32e8f5e-briefready`. Worktree was clean at start. The existing 10D.3 Overview behavior was preserved and extended. No backend, SQL, migrations, API routes, auth, shared contracts, dependencies, or compiler business rules were changed.

## Mandatory delivery matrix

| Workstream | Requested improvement | Previous behaviour | Implemented behaviour | Exact implementation file and location | Verification evidence | Remaining limitation | Final classification |
|---|---|---|---|---|---|---|---|
| 1. Project guidance | Deterministic state-aware recommendations for available workflow conditions | 10D.3 prioritized response, source count, timestamp, verdict only | Added a narrow typed input and priority selection for unavailable, mutation busy, stale project snapshot, submitted response, no source, unattributed source, uncompiled client source, blocking decisions, warnings, unreviewed requirements/assumptions, active questionnaire, and brief review. Existing active questionnaire gets a status check; guidance explicitly says not to republish. | `src/lib/dashboard/project-guidance.ts`; used from `src/components/projects/ProjectOverview.tsx`; snapshot flags passed in `src/components/projects/ProjectWorkspace.tsx` | `tests/project-guidance.test.ts` (8 helper tests); full typecheck and test suite | `Job` does not expose a compilation revision/scope-revision pairing. `compiledAt` establishes whether a result exists, but cannot independently prove freshness after a scope change. Stale here means `useProject` retained an old snapshot after a failed read, not a newly inferred stale compiler result. Baseline history is separate and intentionally not consulted. | PARTIALLY IMPLEMENTED |
| 2. Compiler explanations | Plain-language verdicts and more actionable existing diagnostics | Canonical enum labels “Failed / Warning / Compiled”; diagnostics were message + generic Show action | Keeps canonical status keys (`failed`, `warning`, `compiled`) but presents “Scope needs attention”, “Review recommended”, “Scope checks passed”. Descriptions explain blocking vs non-blocking semantics and human review. Compiler unavailable state distinguishes no source from client source awaiting analysis. Diagnostics show affected requirement/owner when available and link to existing Compile focus, Questions, or source focus routes. | `src/lib/dashboard/verdict.ts`; `src/components/dashboard/VerdictBadge.tsx`; `src/components/dashboard/JobsToolbar.tsx`; `src/components/dashboard/StatFilterCards.tsx`; `src/components/projects/CompilerTab.tsx`; `src/components/projects/ProjectOverview.tsx`; `src/components/projects/brief/BriefExport.ts` | `tests/verdict-presentation.test.ts`; full build/typecheck; existing contract tests | No additional compiler-freshness revision field exists, so no new “scope has changed; compiler is stale” claim was added. Diagnostic source links are offered only when a requirement has source evidence. | PARTIALLY IMPLEMENTED |
| 3. Actionable empty states | Explain missing information, purpose, and next action across dashboard, Sources, Compile, Questions, Brief, Versions | Dashboard and Versions already had meaningful empty/error/loading distinctions. Sources and Questions copy was terse; Brief had generic draft/empty wording. | Improved source first-run copy and compiler’s no-source/ready-for-analysis distinction. Questions now distinguishes no compiler output from no unresolved questions, and points to Sources unless a client-attributed source exists. Brief explains the actual missing prerequisite and links to Sources. Existing dashboard no-project state and successful-empty Versions history remain intact; Versions still only says “No baselines saved yet” after successful `loaded` empty history. | `src/components/projects/SourcesTab.tsx`; `CompilerTab.tsx`; `questions/QuestionsTab.tsx`; `brief/BriefTab.tsx`; existing `dashboard/EmptyState.tsx`; existing `versions/VersionsTab.tsx` load-phase branches | `npm run build`; test suite; source inspection of phase-gated empty states | Full visual review of long empty-state copy and all dashboard/filter permutations was unavailable. Versions/backend history failure remains an error, never treated as an empty list. | IMPLEMENTED (improvements plus already-satisfied dashboard/Versions behavior) |
| 4. Disabled-action explanations | Explain why Compile/import/publish/accept/amend/baseline/compare/export is disabled using existing eligibility checks | Some adjacent explanations existed (consent/attestation, stale response warning, questionnaire already open, baseline eligibility, comparison error, global project stale warning), but not all controls linked to one clear reason. | Added an accessible supporting description to source text analysis; it states write access and entered client source material prerequisites. Existing safety/help copy remains around transcript consent and attestation, questionnaire eligibility and preview, response impact preview/staleness, baseline eligibility/limit/acknowledgement, comparison freshness, and unavailable brief/export data. Did not weaken any `disabled` condition or duplicate eligibility logic. | `SourcesTab.tsx` `analyze-requirements-help`; `ConversationImport.tsx`; `questions/PrepareQuestionnaireDialog.tsx`; `questions/ResponseReviewDrawer.tsx`; `ScopeDialog.tsx`; `versions/VersionsTab.tsx`; `brief/BriefTab.tsx` | Full build/typecheck; existing `tests/versions-model.test.ts`, `tests/stage4-guards.test.ts`, `tests/amendment-safety.test.ts`; gate output below | Not every disabled control has a dedicated `aria-describedby` covering each transient `canWrite`/busy case. Some reasons are already displayed in nearby warning/help regions and global project state. Full uniform disabled-reason coverage was not safe to claim without a broader interaction audit. | PARTIALLY IMPLEMENTED |
| 5. Contextual navigation | Reduce trips through existing routes and handlers | Existing tabs, focus links, evidence controls, response review, and baseline eligibility link were present; Overview diagnostics landed at the Compile tab top. | Overview diagnostics now focus the affected requirement/test. Compiler diagnostics expose the affected requirement and existing resolution via focus, Questions, and source evidence destinations when IDs/evidence exist. Questions no-analysis state routes to an attributed source or Compile as appropriate. Existing response review drawer, Brief scope/evidence links, baseline eligibility → Compile link, and source evidence controls are retained. No mutation is triggered by guidance. | `ProjectOverview.tsx`; `CompilerTab.tsx`; `questions/QuestionsTab.tsx`; existing `ProjectWorkspace.tsx` focus handler; existing `BriefTab.tsx` links; existing `VersionsTab.tsx` eligibility link | Typecheck/build; `tests/project-guidance.test.ts`; source inspection of route and focus targets | No new navigation to action dialogs was added where unsaved input or dialog ownership could be bypassed. Project guidance does not directly open response drawers; it routes to Questions, where the existing review action remains. | IMPLEMENTED |
| 6. Client questionnaire | Plain client wording, clear requirements, safe validation/success/unavailable copy | Intro was broad/technical-adjacent; successful copy said freelancer would review before “finalizing the scope”; fields were application-required but not marked with native `required` semantics. | Intro now says “A few questions about your project”; purpose copy describes clarifying requirements before the next brief and makes review explicit. All radio questions and text inputs that are required by the form are marked required; the page tells clients to answer each question. Success says freelancer reviews and decides whether details need updating—not that submission approves or finalizes scope. Existing generic unavailable message continues to avoid exposing link status. | `src/components/questionnaire/QuestionnaireIntro.tsx`; `QuestionnairePage.tsx`; existing `QuestionnaireUnavailable.tsx`, `QuestionnaireError.tsx` state handling | Full build/typecheck; `tests/contracts.test.ts`, `tests/clarification-publication.test.ts`; no API/submit logic changed | Client visual rendering and browser-native validation messages were not tested. Exact public error wording still depends on existing API error codes; no new contract data was introduced. | IMPLEMENTED |
| 7. Progressive disclosure | Reduce secondary technical density while preserving critical content | Baseline comparison showed requirement metadata inline; compiler already disclosed inactive tests using native `details/summary`; baseline history already used native details for questionnaire history elsewhere. | Comparison requirement title and description stay visible; secondary category/feature/disposition/status/conflict/boundary metadata now sits under a native accessible “Requirement details” disclosure. Existing inactive-test disclosure and questionnaire history disclosure remain. Blockers, warnings, impact, confirmation, and uncertain-write recovery remain visible. | `src/components/projects/versions/VersionsTab.tsx` `RequirementCard`; existing `CompilerTab.tsx` Inactive tests disclosure; existing QuestionsTab history details | Full build/lint/typecheck; source review of retained critical warnings and confirmation content | Compiler diagnostics and comparison test IDs/provenance details still expose some dense secondary technical content; no larger layout change attempted without visual verification. | PARTIALLY IMPLEMENTED |

## Guidance priority and input/output map

| Priority | Condition (authoritative input) | Guidance output | Destination / action | Notes |
|---|---|---|---|---|
| 1 | No Job or `unavailable` | No CTA; unavailable explanation | None | Unknown is not empty |
| 2 | `busy` mutation state | No CTA; wait for mutation | None | No write/retry implied |
| 3 | `useProject.stale` retained snapshot | No CTA; use existing workspace Refresh control | Existing Refresh button above tabs | Stale read snapshot, not compiler freshness |
| 4 | Response with `reviewState === submitted` | Review response | Questions tab | Submitted answer is not applied automatically |
| 5 | Active questionnaire revision differs from current scope | Review stale questionnaire | Questions tab | No automatic revoke or republish |
| 6 | No saved sources | Add requirements | Sources tab | Loaded state only |
| 7 | Sources exist, none attributed to client | Review source attribution | Sources tab | No compiler action inferred for non-client sources |
| 8 | Client source exists, `compiledAt === null` | Analyze source material | Sources tab | Existing analysis handler; no new request |
| 9 | Compiler blockers or unresolved active blocking test | Review blocking decisions | Compile tab | Uses effective states + compiler result |
| 10 | Conflict diagnostic or requirement conflict flag | Review conflicting scope items | Compile tab | Existing evidence and review action only |
| 11 | Compiler warnings exist | Review scope warnings | Compile tab | Non-blocking semantics retained |
| 12 | Any requirement `reviewed === false` or unsupported item exists | Review requirements and assumptions | Compile tab | No assumption becomes included automatically |
| 13 | Active questionnaire at current scope revision | Check questionnaire status | Questions tab | Specifically says no republish needed |
| 14 | Otherwise, compiled state | Review project brief | Brief tab | Human review remains explicit |

`compiledAt` means a compilation result exists. The current frontend contract does not include the scope revision at which it was produced; consequently this guidance cannot safely distinguish a successful result that may be stale by scope revision from a current one. Baseline availability cannot be inferred from `Job` because baseline history is a separate read.

## Disabled-action eligibility evidence

| Action | Existing eligibility source | Previous explanation | New explanation or evidence retained |
|---|---|---|---|
| Analyze/compile source requirements | `SourcesTab`: `canWrite`, nonblank text; selected-source path also requires selected source speaker `client` | UI notes only explicitly selected client-attributed source can be compiled | Added `aria-describedby` help explaining source text and write prerequisites; selected-source copy remains visible. |
| Extract/import transcript | `ConversationImport`: image/file, consent, active project; import additionally requires attested draft matching job/revision and 1–12 valid segments | Consent and review/attestation were already visible | Preserved consent, per-segment editing, attestation, revision guard, and outcome recovery. No AI/retry behavior changed. |
| Publish clarification | `QuestionsTab` + `PrepareQuestionnaireDialog`: server-derived `clientEligible`, no open questionnaire, 1–3 selected, matching scope revision, `canWrite` | Dialog explained eligible questions, open questionnaire, selection, and stale revision | Existing explanation retained; `disabled` checks unchanged. |
| Accept response | `canAcceptResponse` + `canWrite`, non-stale response, matching reviewed revision, server `reviewPreview` | Stale response and missing-preview messages already visible | Retained exact server-preview requirement; no acceptance inferred from answer submission. |
| Apply scope amendment | `ScopeDialog` and `useProject` coordinated mutation/revision safety | Existing stale/revision confirmation and pending state | Existing constraints retained; no alternate handler or parallel eligibility logic added. |
| Save baseline | `getBaselineEligibility`, `canWrite`, successfully loaded history, cap, current preparation, acknowledgement | Visible baseline eligibility, warning/acknowledgement, loading/error and uncertain-write recovery | Existing detailed explanations retained. No baseline availability inferred until successful history load. |
| Compare baseline | Selected baseline, `project.canWrite`, fresh project revisions, retry countdown; comparison freshness model | Existing stale/unavailable/compare error recovery | Existing project stale warning and comparison error recovery retained; exact comparison rules not duplicated. |
| Export brief | Job required for saved export content | Brief unavailable state and disabled buttons | Existing brief unavailable copy remains; no empty placeholder exported. |

## Before-and-after terminology

| Canonical status (unchanged) | Previous UI | Updated UI | Explanation |
|---|---|---|---|
| `failed` | Failed | Scope needs attention | Current compiler reported blocking issues; review existing resolutions |
| `warning` | Warning | Review recommended | Blocking checks pass; non-blocking uncertainty deserves review |
| `compiled` | Compiled | Scope checks passed | Configured checks passed; human review still matters |
| No compilation timestamp | Not analyzed yet / Not compiled yet | Ready for scope analysis only when a client-attributed source exists; otherwise Nothing to analyze yet | No compilation is not presented as failure or success |
| Project read stale | Existing stale snapshot warning | Guidance directs the user to existing Refresh control | Does not claim compiler result is scope-stale |

## Changed-file inventory

- `src/lib/dashboard/project-guidance.ts` — expanded deterministic helper with narrow typed subset input and priority.
- `src/components/projects/ProjectOverview.tsx` — stale/busy input and focused diagnostic navigation.
- `src/components/projects/ProjectWorkspace.tsx` — passes existing stale/busy project state to Overview.
- `src/lib/dashboard/verdict.ts` — plain-language verdict labels/descriptions; canonical keys untouched.
- `src/components/dashboard/VerdictBadge.tsx` — accessible name includes explanation.
- `src/components/dashboard/JobsToolbar.tsx` — plain-language verdict filter labels.
- `src/components/dashboard/StatFilterCards.tsx` — plain-language “Needs attention” hint.
- `src/components/projects/CompilerTab.tsx` — source-dependent analysis readiness and diagnostic context/actions.
- `src/components/projects/SourcesTab.tsx` — first-source guidance and associated analysis help.
- `src/components/projects/questions/QuestionsTab.tsx` — distinct no-analysis/no-open-decisions copy and source-aware route.
- `src/components/projects/brief/BriefTab.tsx` — actual brief prerequisite and Sources link.
- `src/components/projects/brief/BriefExport.ts` — human-readable status and differentiated draft warnings.
- `src/components/projects/versions/VersionsTab.tsx` — requirement secondary metadata disclosure; existing eligibility and history recovery preserved.
- `src/components/questionnaire/QuestionnaireIntro.tsx` — client-first purpose and intro copy.
- `src/components/questionnaire/QuestionnairePage.tsx` — required form semantics and truthful success copy.
- `tests/project-guidance.test.ts` — 9 focused production helper scenarios.
- `tests/verdict-presentation.test.ts` — canonical values and presentation copy tests.
- `docs/round3/evidence/stage-10d3b-workflow-remediation.md` — delivery matrix, guidance priority, eligibility evidence, verification and limitations.

## Regression tests and quality gates

Baseline before remediation: **176 tests across 25 files**. Final: **181 tests across 26 files**; all prior tests retained. The new regression coverage expands the guidance helper to nine scenarios and adds one verdict presentation test; existing tests were not removed or weakened.

- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `npm run check:contract` — PASS.
- `npm run test:contract` — PASS, 26 files / 180 tests.
- `node scripts/check-offline.cjs` — PASS; 18 TS syntax checks, 34 invariants, 6 SQL/RLS checks, 17 endpoint registry/document checks, 10 RPC parameter checks. Script explicitly does not execute PostgreSQL or Zod runtime.
- `npm run build` — PASS; Next.js optimized build, route generation and embedded TypeScript check.
- `git diff --check` — PASS at final diff inspection.

Pre-existing sanitized expected diagnostic logging appeared from negative route/provider tests; no test failed. One intermediate parallel check caught a TypeScript literal-inference issue in a test fixture; it was corrected and the final full build and subsequent typecheck passed.

## Visual, backend, and remaining limitations

- Browser tooling remains unavailable: no local Chromium/Chrome executable and no Playwright/Puppeteer package resolved. No light/dark screenshots, viewport, keyboard, public client browser, or visual acceptance is claimed.
- No live API/database/auth environment was used; no production data or billable AI calls were made.
- Baseline history read errors remain dependent on the separate existing baseline endpoint. The UI preserves error/reconciliation state and does not translate failed reads to empty history.
- Contract lacks compile-result scope revision, so compiler freshness relative to current `scopeRevision` cannot be computed safely.
- Disabled-action explanations are not fully unified across all temporary `canWrite`/busy states; existing action-specific warnings and validation remain, with one new associated explanation for source analysis.
- Some compiler and comparison metadata remain dense and should be considered for visual follow-up.

**Overall assessment:** Source-supported improvements were implemented across all seven workstreams, but items explicitly classified PARTIALLY IMPLEMENTED remain incomplete. Do not call this a complete usability acceptance. Visual and live integration verification are pending. No Stage 10D.4 work was started.
