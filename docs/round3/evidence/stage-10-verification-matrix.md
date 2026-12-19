# Stage 10 — Release verification matrix

Planning and status record; Stage 10B–10D execution is not authorized by this document. Use only approved disposable infrastructure and synthetic data. Record exact commit, environment, commands, safe outputs, and actual artifacts. Do not convert unexecuted checks into passes.

Status vocabulary: **PASS**, **FAIL**, **NOT RUN**, **BLOCKED**, **NOT APPLICABLE** (with reason). Stage 10A static checks are recorded separately in `stage-10a-release-candidate.md`; they do not satisfy live database, provider, browser, or security gates.

## Stage 10B — Database and security

| Gate | Procedure / expected result | Required infrastructure | Evidence | Current status |
|---|---|---|---|---|
| B-DB-01 Fresh migration | Apply Round 2 then Round 3 migrations to fresh disposable DB; schema, constraints, functions and policies install cleanly | Disposable PostgreSQL/Supabase, SQL client | Versioned migration output and schema checks | BLOCKED — no DB/client/Docker |
| B-DB-02 Populated compatibility | Apply Round 3 after representative Round 2 rows; old rows and behavior preserved | Disposable populated Round 2 DB | Before/after fixture counts and migration logs | BLOCKED |
| B-SEC-01 RLS/owner isolation | Two independent users; own job allowed, foreign job/baseline denied as NOT_FOUND; anon/direct REST/RPC denied as designed | DB, auth project, two users | Sanitized matrix for each identity and role | BLOCKED |
| B-CI-01 Atomic conversation import | Concurrent same-revision import/update; exactly one valid writer; append only reviewed source records; no partial append | DB, two concurrent clients | RPC outputs, final row/revision/source ordering | BLOCKED |
| B-AC-01 Atomic questionnaire replacement | Concurrent next/next and next/revoke; one live questionnaire; previous link invalid only after committed replacement; rollback preserves prior state | DB, SQL fault injection | Transaction traces and final questionnaire states | BLOCKED |
| B-SV-01 Baseline immutability | Create baseline; verify snapshot unchanged after later scope/doc edits; no scope/doc revision bump on capture | DB and test identity | Snapshot hashes/revisions before and after | BLOCKED |
| B-SV-02 Limits/uniqueness | Verify baseline count/size limits, duplicate revision-pair rejection and concurrent version allocation serialization | DB and concurrent clients | Constraint/RPC outcomes and ordered versions | BLOCKED |
| B-DB-03 Rollback | Inject failure within multi-statement RPC; all mutations roll back | Disposable DB with controlled failure method | Transaction result and unchanged state | BLOCKED |
| B-DB-04 Stale revisions | Submit stale scope/doc revisions to each relevant operation; conflict, no write | DB/API auth | Requests, response codes, unchanged revisions | BLOCKED |

## Stage 10C — Live AI and API

| Gate | Procedure / expected result | Required infrastructure | Evidence | Current status |
|---|---|---|---|---|
| C-CI-01 Gemini extraction | With consent and synthetic screenshot, execute configured model; structured output validates; revision stays server-bound; no automatic source write | Authorized Gemini key/model, disposable app/DB | Sanitized run ID, model config identifier, schema result; no image/transcript | BLOCKED — key/model absent; no billable request authorized |
| C-CI-02 Provider failure | Simulate invalid output, timeout/quota and provider failure; safe errors, no write, manual text path remains | Provider test config or controlled mock + API | Safe response codes and DB unchanged proof | NOT RUN — mock tests exist; live behavior blocked |
| C-CI-03 Consent/rate limit | Missing consent rejected before provider; shared owner AI limit enforced | API auth, Gemini config, DB | Request counts, provider-call spy/logs without content | BLOCKED |
| C-API-01 Authenticated API | Execute implemented operations as owner; strict request/result validation and typed status/envelopes | Disposable Supabase auth and app | Sanitized per-operation results | BLOCKED |
| C-SEC-01 Foreign-resource rejection | Access another test user's project and baseline; reject without data leakage | Two users and app/DB | Sanitized owner/foreign result matrix | BLOCKED |
| C-SEC-02 Error/log privacy | Inspect server logs for no source text, screenshot, API secret, token/hash or share URL; public error sanitized | Running app, log access | Redacted log review and findings | BLOCKED |
| C-REG-01 API regression | Run current complete static suite and backend scripts against integrated disposable target | App plus DB/auth and two users | Exact outputs, test counts and SHA | NOT RUN live; static suite PASS at Stage 10A |

## Stage 10D — Browser and product acceptance

| Gate | Procedure / expected result | Required infrastructure | Evidence | Current status |
|---|---|---|---|---|
| D-AUTH-01 Login | Sign in as disposable owner; session persists and logout clears session | Browser executable, Supabase auth, app | Actual browser recording/screenshots, sanitized identities | BLOCKED — no browser or auth config |
| D-CI-01 Project and revision-zero import | Create synthetic project at scope revision 0; choose synthetic screenshot; consent; extraction returns editable draft | Browser, app, Gemini, DB | Project/test IDs, actual outcome and safe screenshot | BLOCKED |
| D-CI-02 Edit/attest/compile | Edit segments and speaker labels, remove segment, attest, import; choose saved client source and compile; review evidence | Same as above | Saved source/revision, compile result and evidence view | BLOCKED |
| D-AC-01 First questionnaire | Prepare/preview/publish; open public form in separate browser context; submit synthetic response | Browser with separate contexts, auth/API/DB | Questionnaire/response IDs, no share token in evidence | BLOCKED |
| D-AC-02 Explicit review/second round | Preview then explicitly accept; verify canonical test changes; prepare/preview/publish adaptive next round; prior link behavior correct | Browser, DB, API | Before/after scope/test IDs and round history | BLOCKED |
| D-SV-01 Baseline/amendment/compare | Create working baseline; append synthetic request, compile/review with stable ID; compare selected baseline and inspect provenance/test changes | Browser, DB, API | Baseline and requirement IDs, exact diff; no cost/legal claims | BLOCKED |
| D-BR-01 Export/reload | Export/copy/print brief, reload project; state and revisions persist | Browser and configured app | Actual exports and reload observations | BLOCKED |
| D-UI-01 Responsive/themes | Check 360, 768, 1440 px in light/dark; no clipped controls or navigation loss | Browser, app | Viewport screenshots/findings | BLOCKED |
| D-A11Y-01 Keyboard | Keyboard-only navigation, focus order/visibility, dialog semantics, labels, reduced motion; manually document limits | Browser, app; optional approved audit tooling | Actual results; no WCAG claim without assessment | BLOCKED |
| D-REC-01 Recovery | Exercise stale revisions, ambiguous write, refresh/reconcile, lost share URL, logout/login, retry limits | Browser, API/DB | Actual observations and resulting DB state | BLOCKED |

## Stage 10E — Final release sign-off

| Gate | Procedure / expected result | Required infrastructure | Evidence | Current status |
|---|---|---|---|---|
| E-REG-01 Full regression | Re-run lint, both typechecks, all tests, offline checker, audits and final production build after all fixes | Reproducible Node/npm toolchain | Full command output and counts at exact SHA | NOT RUN for Stage 10E; Stage 10A equivalent passed except one initial intermediate typecheck failure was corrected and final rerun passed |
| E-SEC-01 Security review | Close ownership/RLS, logging/privacy, auth/session, stale/duplicate/concurrency findings | Stage 10B/C results | Findings and closure evidence | NOT RUN |
| E-DEF-01 Defect closure | Triage all failures; no unresolved critical defects or prohibited claims | All prior gates | Defect register and retest evidence | NOT RUN |
| E-RC-01 Candidate identity | Tag/identify exact local candidate and dependencies; no deployment in this stage | Git checkpoint and approved release process | Exact reachable commit and lockfile identity | NOT RUN |
| E-EVID-01 Evidence completeness | Ensure all required execution outputs, screenshots, logs and limitations are factual and sanitized | Complete Stage 10B–10D evidence | Evidence index and review | NOT RUN |
| E-REL-01 Deployment readiness assessment | Separate approval decision after mandatory gates; no inference from local build | Authorized release owners and deployment process | Explicit approval decision and deployed SHA if later authorized | NOT RUN; production readiness not established |

## Stage 10A infrastructure finding / handoff

Stage 10A has a reproducible local dependency install and local static/build checkpoint. It has no PostgreSQL client/server, Docker/Podman, authorized disposable database, Supabase project configuration, browser executable/automation, Gemini credentials, or test identities. The project-local Supabase CLI is installed, but cannot substitute for those resources. **Stage 10B cannot proceed immediately.** Follow the explicit disposable-environment prerequisites in `stage-10a-release-candidate.md`; obtain authorization before provisioning or connecting to any project. Never use production data.
