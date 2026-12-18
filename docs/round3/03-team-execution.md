# Round 3 developer execution and integration guide
Status: proposed assignments for team review. Deadline unknown; 72h schedule is a planning assumption, not confirmed event duration.

## Branch policy
- This foundation branch is docs only. Keep main at audited Round 2 SHA 9a63ae52a3347dab87daacf5c28de34052d339c0 until explicit release approval.
- Vinit leads contract PR into round3/foundation: strict new schemas/types/route registry, examples and offline checker changes. No workstream branches based on unrelated older integration branches. After team review merge contract PR into foundation, record its exact commit, branch all vertical slices from it.
- Separate branches: round3/conversation (Vinit), round3/adaptive-core (Prateek), round3/persistence (Ayushman), round3/clarification-ui (Aastha), round3/versions-ui (Sneha). Ayushman provides generated database type file and RPC adapters via foundation PR, avoiding independent competing copies. Feature branches regularly merge latest foundation, never force-push shared work. No secrets or real chats.
- API route wiring belongs to corresponding service owner; shared src/lib/contracts/*, protocol, http body cap and db/types ownership coordinated through Vinit. Do not all edit ProjectWorkspace or useProject concurrently: Vinit owns shared tab/router/mutation integration. No full redesign, no framework migration.
- Preserve clean Round 2 baseline and user local/stashed changes. Review PR diff + tests; don't merge broken typecheck, no test disabling or dummy production data.

## Workstreams with explicit handoff
| ID | Owner | Main work | Files / boundary |
| --- | --- | --- | --- |
| F0 | Vinit with all | Baseline checks, contract freeze, integration owner | contracts/protocol.ts, schemas.ts (R3 schema definitions), scripts/check-offline.cjs, tests/contracts.test.ts, docs/round3 |
| F1 | Ayushman | Additive table + two RPCs, data access, baseline/next publication atomicity, privileges | migration, types/database.ts, backend/repository.ts and new owner-safe baseline adapter; staging scripts |
| F2 | Prateek | Pure deterministic clarification reason mapping, baseline diff engine, canonical services + tests | src/lib/compiler/round3/clarification.ts, scope-diff.ts (proposed), backend/round3/clarification.ts, baseline services; API routes getClarificationPlan/publishNext/listBaselines/createBaseline/compareBaseline |
| F3 | Vinit | Image disclosure/upload, bounded provider extraction, transcript review and atomic import, source retry | backend/round3/conversation.ts, ai/conversation.ts, API conversation routes, SourcesTab + conversation components; shared HTTP op-only cap |
| F4 | Aastha | Guided round publication, current/previous rounds, reasons, new/reopened decisions, public form QA | QuestionsTab + Prepare/Share dialog and round components; typed getClarificationPlan/publishNext; keep public form contract |
| F5 | Sneha | Versions tab UI, baseline dialog, version list, scope comparison and changed checks, theme/responsive QA | components/projects/versions/*; no client-side classification logic; Vinit adds workspace tab/navigation |
| F6 | Vinit + all | Integrate, test, demo, docs | shared hooks, routes, final baseline and evidence |

Dependency edges: F0 unlocks all. F2 pure diff/recommendation tests and F3 draft extraction/UI can begin against approved schemas while F1 migration progresses. F4 and F5 may build components against labelled test fixtures in tests only; no live fallback. F1 required before publication replacement and baseline live integration; F2 API ready before F4/F5 live tests. F3 reuses existing br_apply_scope (not blocked by new table). Vinit integrates and ensures all canonical project states refresh after mutation. Ayushman tests provider/DB safely without sharing live secrets in chat.

## 72h time-box if available
0–6h: baseline, contract review/freeze, establish disposable test DB, confirm test credentials and exact round deadline.
6–18h: F1 migration and adapters, F2 pure comparison/reasons, F3 image extraction and import, F4/F5 components.
18–30h: F2 services/routes, F4 first live guided round; F3 full evidence path.
30–42h: F5 live baseline create/compare; end-to-end cross-slice flow.
42–48h: integration review, critical fixes, P0 freeze.
48–66h: all original gates + new tests, keyboard/mobile/theme/permissions, fresh demo evidence; optional visual graph only after P0 all pass.
66–72h: preview deployment, two-device rehearsal, README, pitch and final release decision. User authorization and team's review required before main merge/deploy.

## Daily handoff template
Commit SHA + branch + exact operation changes (must match frozen shapes), migration/test instructions, executed test counts, known failures, dependencies, no secret values. Include screenshot only of synthetic/authorized demo. Report status honestly as SOURCE, TESTED_LOCAL, TESTED_LIVE, BLOCKED.
PR acceptance: no contract drift, clean typecheck + existing contract tests + added tests, production build, reviewed migration if relevant, feature-specific gate evidence. If not ready, keep branch separate.

## Team kickoff checklist
1. Each person pulls latest main and preserves local work. Fetch round3/foundation once published, review all five specs. Confirm role/available hours and deadline; flag concerns. Do not start from stale branches.
2. Vinit assigns contract PR; all owners approve before parallel write. Create branches AFTER contract anchor, not before.
3. Each developer writes feature tests before promotion; scope is P0. Collect actual evidence with SHA in docs/round3/evidence (redact tokens/personal data). No claim full app works until latest combined preview passes.
