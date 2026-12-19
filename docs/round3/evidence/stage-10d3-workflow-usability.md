# Stage 10D.3 — Workflow usability evidence

## Investigation and scope

Branch `arena/f32e8f5e-briefready`, base/current starting commit `c8e6ff743349fb3ecab5a514dd3e470bc8af61a5`. Reviewed the Stage 10D.1 frontend audit, Stage 10D.2 design-system evidence, master specification, shared contract, acceptance gates, and project overview/workspace, compiler, questions, versions, public questionnaire, and dashboard state. The existing implementation already has authoritative project snapshots, explicit query-tab navigation, response-review routing, compiler diagnostics, baseline eligibility/recovery, and public question counts. Changes therefore reuse the existing project job and current navigation rather than introducing another workflow mechanism.

### Priority matrix and input/output mapping

| Priority | User need | Existing authoritative input | Deterministic output / existing destination | Safety boundary |
|---|---|---|---|---|
| P1 | Understand the next useful action | Loaded `Job.responses`, `Job.state.sources`, `compiledAt`, and `compile.verdict` | Overview card explains why and links to Questions, Sources, Compile, or Brief | No inferred empty state when `job` is null; response review precedes all other suggestions; no automatic write |
| P1 | Understand a passing verdict | Backend compiler verdict already presented by `VerdictBadge` | Guidance says configured checks passed while human review remains necessary | No changed compiler semantics or guarantee of completeness |
| Existing navigation retained | Reach workspace areas and deep-linked records | Existing `?tab=` and `?focus=` navigation | Existing tab links and focus behavior | No wizard/locked progression |
| Existing recovery retained | Recover baseline history safely | Existing VersionsTab read-error/reconciliation handling | Existing manual refresh/retry controls | Failed history read remains unknown, never “no baseline” |

## Before / after workflow

| Workflow state | Before | After |
|---|---|---|
| Project unavailable | Overview showed generic “data unavailable” and no rationale/action | Helper returns no CTA and explicitly says project details are unavailable; no empty-state inference |
| Submitted response exists | Generic review response CTA | Overview explains the submitted response needs review and routes to Questions first |
| No captured sources in loaded snapshot | Add requirements CTA | Same working Sources destination, with explicit reason based on loaded snapshot |
| Sources exist but no compiler timestamp | “Compile the scope” CTA | “Review scope” with explanation that no compiler result exists; Compile remains the destination |
| Compiler result is not compiled | Review scope CTA | Same action with explanation that reported decisions/uncertainty should be inspected |
| Compiler result is compiled | View brief CTA | Same action with explicit reminder that configured checks passing still needs human review |

## Files changed

- `src/lib/dashboard/project-guidance.ts` — new pure, deterministic project guidance selector.
- `src/components/projects/ProjectOverview.tsx` — consumes helper for explanation and current working destination.
- `tests/project-guidance.test.ts` — focused production-helper tests for unavailable data, priority, and all workflow branches.
- `docs/round3/evidence/stage-10d3-workflow-usability.md` — this evidence report.

No API, backend, database, contract, auth, compiler rules, dependencies, or persistent workflow state changed. No publication, acceptance, baseline creation, requirement mutation, or retry was automated.

## Verification

| Gate | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run check:contract` | PASS |
| `npm run test:contract` | PASS — 25 files, 176 tests; before this change 24 files / 171 tests. Five focused tests added; existing tests preserved. |
| `node scripts/check-offline.cjs` | PASS — 18 TS syntax checks, 34 invariants, 6 SQL/RLS checks, 17 endpoint registry/document checks, 10 RPC parameter checks. Script notes PostgreSQL/Zod runtime not executed. |
| `npm run lint` | PASS |
| `npm run build` | PASS — optimized Next.js production build and route generation. |
| `git diff --check` | PASS |

Test output contained pre-existing sanitized expected diagnostic logging from route/provider negative tests; no test failures. The package and executable check did not find Playwright or a local Chromium/Chrome executable. Consequently no browser visual/interaction acceptance, responsive viewport check, or real API workflow was performed. Do not treat build/test results as visual acceptance.

## Limitations and deferred scope

This guidance is intentionally concise and uses only the loaded job snapshot. It does not add dashboard-level project-state predictions, new compiler terminology/statuses, action-disable redesign, or public questionnaire copy changes; those need broader evidence/interaction review. It does not change how existing diagnostics or baseline safeguards work. Full browser acceptance, integration against configured disposable identities/database, and live workflow acceptance remain unverified and are not claimed. Stage 10D.4 is deferred; no work from that stage is started here.
