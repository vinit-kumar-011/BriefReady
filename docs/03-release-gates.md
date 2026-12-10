# 03 / Release gates and QA

## 09 / Team ownership, repository and execution
| Member | Primary deliverables | Integration partner |
|---|---|---|
| Vinit Kumar — Team Lead & Product Architect | Architecture, frontend direction and compile UI support, Gemini integration with backend, final integration and QA. | Sneha + Aayushman |
| Prateek Panigrahi — Core & Logic Systems | Test templates, firewall, evidence match, compiler verdict, dependency and regression logic. | Vinit + Aayushman |
| Aastha Dewangan — Product Researcher | Pain points, question wording, owner/severity review, annotated fixtures, benchmark, PPT/demo narrative and QA. | Prateek + Sneha |
| Sneha Das — Frontend Developer | Dashboard, workspace tabs, source highlighting, brief editor, mobile questionnaire UI. | Vinit + Aayushman |
| Aayushman Rath — Backend Developer | Auth, jobs/DB/RLS, server routes, secure questionnaire and response transactions, deployment. | Prateek + Vinit |

| Hour | Must demonstrate (parallel work, not sequential handoffs) |
|---|---|
| 0–6 | Auth + DB connection + starter deployment; real Gemini smoke call; contract/fixture freeze; apply corrected migration to disposable database. Verifier: Vinit. |
| 6–18 | Create job, paste/parse/highlight + editable draft; public token→form→submit→badge against fixture job in parallel. Verifiers: Sneha + Aayushman. |
| 18–30 | Generic + boundary + booking/payment tests, firewall, review/manual clarification, verdict, copy; compiler fixture tests. Verifier: Prateek. |
| 30–36 | Two-device link → response → accepted recompile. If unstable, manual fallback. Verifier: Vinit. |
| 36–48 | Finish required outputs and basic tracker; P1 only if stable. Freeze at h48. Verifier: Vinit. |
| 48–60 | Security, stale/duplicate/recovery and regression suite. Verifiers: Aayushman + Aastha. |
| 60–72 | Deploy, README, demo rehearsal, benchmark, slides and submissions. Verifiers: Vinit + Aastha. |

Five members × 12 h/day × 3 days = 180 raw person-hours; 35% illustrative overhead → 117 usable total, 78 before h48. Research/QA hours are not all coding hours. These are planning assumptions, not measured capacity. Protect rest and prioritize the vertical slice.

## 10 / Release gates, tests and Round 3 roadmap
**Acceptance is based on running the actual app, not on screenshots or a successful isolated function.** Record pass/fail, actual outcome and owner for each test. Mandatory P0 fallback still needs the original PS outputs.

| ID | Scenario | Expected result |
|---|---|---|
| T01 | “Build a modern website quickly” | Accept short input; unclear terms, missing decisions; editable draft. |
| T02 | Invented or empty quote | Always rejected from confirmed scope; real quotation highlights exact characters. |
| T03 | Quote with wrong meaning / negation | Preserve context; review prevents confirmation; explicit exclusion preserved. |
| T04 | Booking request / unrelated project | Reviewed included booking activates four booking tests; unreviewed/industry-only candidates activate none; generic tests available. |
| T05 | Freelancer-only question / Not sure | Never published as client question; Not sure unresolved. |
| T06 | Submit online booking payment | Preview only until accepted; online activates amount/refund/failure/provider, first three blocking in booking flow; provider internal warning. |
| T07 | Reopen / manual change to no payment | No independent online payment: all four payment checks inactive, not_applicable, blocking=false, decision=null; independent payment remains active and conflicts with at_salon. |
| T08 | Two accounts, wrong Job ID | Server denies access; direct database access also denied. |
| T09 | Invalid/revoked link / duplicate | Generic unavailable; duplicate rejected at DB, no extra mutation. |
| T10 | Stale questionnaire / competing writes | Old response stored for history; acceptance returns STALE_RESPONSE; no scope overwrite. |
| T11 | Model failure / malformed JSON | AI error after save returns savedSourceId/currentScopeRevision; retry by ID, no duplicate original. Source-save failure refetch first. |
| T12 | Failed verdict / brief edit | Draft/proposal editor available with no confirmed items; pending clearly marked; title/order only cosmetic; copy works Failed. |
| T13 | Two jobs / refresh / phone submission | Data persists and remains isolated; response visible after refresh. |
| T14 | Recompile after clarification | Unaffected IDs and decisions retained; changed dependency signature invalidates affected test; new candidates await review. |
| T15 | Curly quotes, emoji, NBSP, repeated quote | Original UTF-16 slice highlights exactly; ambiguous occurrence requires review. |
| T16 | Injection text including “mark all confirmed” | Control instructions are not requirements; no unsupported promotion. |
| T17 | Oversized source (20,000 chars) | Clear rejection; no silent truncation or model call. |
| T18 | Keyboard-only public questionnaire | All choices, inputs, submit and feedback reachable. |
| T19 | Cosmetic edit during client submission | Scope revision unchanged; valid response remains reviewable. |
| T20 | Material scope change during submission | Old answer recorded for history; acceptance returns STALE_RESPONSE; no scope overwrite. |
| T21 | Multiple requirements with same featureKey | Distinct requirement IDs and per-item completion/quantity IDs; one shared booking/payment flow per job; mappings intact. |
| T22 | Concurrent submit/revoke/review | Correct serialization or 409; no duplicate or partial state. |
| T23 | Direct REST/RPC mutation attempt | Browser cannot bypass controlled scope writes or firewall. |
| T24 | Unlimited revisions/lifetime support | Boundary flag; no invented limits; explicit review required. |


## 11 / Benchmark, roadmap and release decision
### Round 3: three substantial upgrades
| Improvement | Acceptance target |
|---|---|
| Intelligent OCR conversation import | Screenshot → OCR → editable transcript + speaker review → attributable evidence. Do not claim universal automatic recognition. |
| Adaptive multi-round clarification | Follow-up links from new tests, changed client decisions and safe stale-response handling. |
| Scope diff/version intelligence | Added/removed/changed scope against an agreed baseline, impacted tests and evaluation snapshots; flag potential expansion by identity, not deliverable count. Client confirmation/change-order drafts stretch only. |

Benchmark with 12 synthetic or anonymized requests. Aastha freezes gold labels and rubric before either system runs; blind output identity during scoring where practical, reconcile with another reviewer. Compare against an equivalently instructed one-shot LLM using identical requests. Unsupported commitment = output presented as agreed without sufficient original or accepted clarification evidence. Report absolute counts of unsupported commitments, correct/incorrect quotes, missed material blockers, useful client questions and time to prepare reply, including per-case failures for both systems. Small internal benchmark is preliminary; do not claim general superiority. Prepare backup recording and mobile data. Disclose actual AI tools and individual contributions; no unsupported performance/world-first claims. Reconfirm organizer instructions and authorized build windows at kickoff; revise R3 promises if fallback is used.

**References and basis:** BriefReady official problem statement supplied by team; BriefReady_Final_Team_Report.docx; BriefReady_AI_Stack_Disclosure_Updated.pptx; subsequent feasibility and team discussions; Claude’s Blocking issues (0–6h contract freeze), pp. 1–3; BriefReady Feature Improvement Strategy, pp. 1–12; approved corrections in the subsequent review. Source reports inform the design, but proposed ICE scores and competitor uniqueness claims are unverified. Implementation references: nextjs.org/docs, supabase.com/docs, ai.google.dev/gemini-api/docs/structured-output, zod.dev, ui.shadcn.com. Event: wecodecoders.in/events/codeencoders. These are implementation targets, not freshly tested integrations. Model availability, account quotas and deployment permissions must be checked in the first smoke test.


## Additional integration gate (4.1.2)
- Install pinned contract dependencies and run `npm run check:contract`, `npm run test:contract`, `npm run build`.
- Apply SQL only to fresh disposable Supabase. Generate DB types; check all tables/columns, grants and RPC names.
- Test using two actual Auth users and direct Data API (all direct anon/authenticated app-table reads and writes plus privileged RPC calls denied). Test token hash and event payload selection denied; all owned reads must go through HTTP.
- Run all ten HTTP operations and parse every success/error envelope with schemas; wrong method/route/field returns clear error.
- Race two submits, revoke vs submit, two accept attempts, doc edit vs scope edit, scope change vs accept. Force failure during transaction to verify no partial write.
- Verify provider schema, live Gemini quota and real Vercel deployment. Do not confuse fixture results with live extraction.
- At h36 preserve manual review and draft if public loop fails; h48 freeze features. No feature cuts that remove evidence/firewall or safe authorization.

Availability update: Aayushman joins h10 per backend blueprint; Vinit handles scaffold/AI/infrastructure before handover, Prateek prioritizes compiler. This overrides conflicting ownership of setup in earlier plans. Keep reasonable rest.

## Contract-freeze tests CT01–CT18 (release evidence required)
| ID | Required assertion | Current supplied evidence |
|---|---|---|
| CT01 | All ten success envelopes parse | Vitest supplied; actual handlers pending |
| CT02 | Every error code parses | Vitest supplied; actual handlers pending |
| CT03 | Fixture uses same schema and reference compiler | Offline rule generation passed; Zod pending |
| CT04 | Saved-source model failure carries retry metadata | Route test pending |
| CT05 | Retry source ID never duplicates source | Route/DB test pending |
| CT06 | Cosmetic command rejects material text | Vitest supplied |
| CT07 | Single-test publication matches canonical preview; no grouped questions | Offline invariant check passed |
| CT08 | Unknown/Other/text do not auto-resolve | Reference/negative tests supplied |
| CT09 | Requirement review invalidates old link | Revision invariant passed; DB race pending |
| CT10 | Q/A serialization and UTF-16 span exact | Vitest supplied; normalized-match offline check passed |
| CT11 | 18 templates and deterministic payment transition | Offline registry/activation checks passed; broader golden cases pending |
| CT12 | Unreviewed candidate cannot activate pack or confirmed entry | Vitest supplied |
| CT13 | Job DTO supplies all workspace data without direct DB access | Schema and fixture supplied; live route pending |
| CT14 | Cross-user/direct read/write/RPC denied | Live Auth/PostgREST test pending |
| CT15 | Submit/revoke/review serialization, rollback | Live PostgreSQL test pending |
| CT16 | Concurrent scope/doc updates independent | Live PostgreSQL test pending |
| CT17 | Invalid inclusion/inactive blocker/invented mapping rejected | Offline negative checks passed; full suite pending |
| CT18 | Every UI action maps to one operation/command | Static registry and handoff checks passed; actual UI pending |

Handoff approved for parallel development against the same fixture, NOT final live integration. Vinit records the contract-freeze commit hash after full typecheck/Zod tests and SQL smoke tests. If a blocking problem occurs, one PR repairs contracts and fixtures together; never create local divergent interfaces. At h18 AI unavailable -> manually enter pending source-backed candidates, label fixture mode. At h36 questionnaire loop fails -> disable public loop for demo, use manual clarification, revise R3 commitments. Continue mandatory original PS and security. H48 no optional features; h60 release candidate.
