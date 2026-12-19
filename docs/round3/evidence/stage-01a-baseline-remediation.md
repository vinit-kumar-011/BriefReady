# Stage 1A — Baseline remediation evidence

## Stage 1A.3 result: React/lint remediation PASS

The approved Round 3 foundation documentation is incorporated exactly by cherry-pick `aed2190` from `e2ba0efa1c630a8cd3539707293c9fbb64c18651`. No Stage 1 contracts, endpoints, migrations, or compiler behavior were added or changed.

### React and lint corrections

- `ErrorPanel.tsx`: render the selected Lucide icon with `createElement` rather than creating a JSX component type from a render-local variable. Icon mapping, message, action, and styling are unchanged.
- `MobileNav.tsx`: key a small drawer-state child by pathname. Navigation through Next routing and browser history now resets open state by remount rather than effect-driven `setOpen`; Escape and accessible dialog controls remain.
- `SourcesTab.tsx`: track focus and availability with React's guarded render-time state adjustment; source display derives from current valid selection, original, then first source, so disappeared IDs fall back without mirrored prop effects. Late-arriving focused sources and focus changes are selected, and newly created-source selection remains event-driven.
- `QuestionsTab.tsx`: removed effect that cleared local one-time share URL. It remains tied to questionnaire ID and is displayed only when `liveShareUrl` verifies that exact questionnaire remains active and unrevoked. No token reconstruction or recovery was introduced.
- `JobsDashboard.tsx`: moved selected-job fetching into a small child with request-keyed result state and an active-request cleanup guard. A changed selection renders loading/null immediately, and prior requests cannot update state after cleanup; detail loading and unavailable states remain.
- `QuestionnairePage.tsx`: token-keyed inner component isolates state per token. The initial request is an external fetch in the effect; state updates happen only after async completion. Generation and lock refs still prevent stale responses and duplicate submissions. Manual reload path remains.
- `use-jobs.ts`: initial external fetch now lives directly in the mount effect, with ordering and unmount invalidation retained. Manual refresh uses the existing shared load function and error classification.
- `useProject.ts`: per-project `busyFor` and cooldown state are derived by ID rather than cleared synchronously during project switch. Initial fetch runs directly as effect-owned external synchronization; project/request generation and sequence checks remain, and component cleanup invalidates in-flight work. Invalid project IDs derive the `missing` phase.
- `AuthPage.tsx`: internal dashboard navigation uses `router.push`; auth methods and destinations are unchanged.
- Warnings: removed unused imports; preserved fixture output while explicitly consuming the intentionally excluded `optionMappings`; removed unused reference compiler/test imports. Existing test assertions and fixture content were not altered.
- CommonJS lint override remains limited to `scripts/*.cjs`.

### Font/build remediation retained

All five Google font imports (Geist, Geist Mono, Inter, Newsreader, Playfair Display) remain removed. System stacks are configured locally, with a known visual typography difference; no font assets are fabricated and no external font requests are required during production build.

### Verification after Stage 1A.3

- `npm run lint`: passed, no errors or warnings.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: 6 files, 60 tests passed.
- `node scripts/check-offline.cjs`: passed (8 TS syntax transpiles, 34 invariant checks, 5 SQL/RLS checks, 10 route/document checks, 8 RPC parameter checks).
- `npm run build`: passed without Google Fonts access.
- `git diff --check`: passed.
- Browser visual checks and authenticated workflows were not run; manual review remains required.

### Security audit carried forward (separate workstream)

Fresh npm audit JSON in the earlier remediation reported 1 moderate, 1 high, and 2 critical package groups. Production-only audit reported one high Zod finding. Recorded IDs/ranges: Zod GHSA-mrhx-c7xc-m3w5 (`<4.6.6`, installed 3.25.76; oversized constrained collection validation may exhaust memory); Vitest GHSA-5xrq-8626-4rwp (Vitest `<3.2.6` UI server arbitrary file read/execute); `@vitest/mocker` GHSA-82fw-gwwq-j7x9 (`>=2.1.0 <4.1.11`, path traversal) and GHSA-qxg6-89mg-rqv8 (`<4.1.12`, unauthenticated mock registration); `tinypool` GHSA-5gmw-xhrv-c9v3 (`<=2.1.0`) and GHSA-85c8-ppgw-ccpr (`<2.1.2`), prototype-pollution/RCE paths. Audit metadata suggested Zod 4.6.7 and Vitest 5.1.2, both major upgrades. This React/lint-only stage did not change or re-evaluate dependency security; package files preserve the previously isolated Vitest 3.2.7 update. Dependency security is not a blocker for this lint remediation task, but remains a separate production release gate.

### Stage 1B / release readiness

React and ESLint remediation is complete; shared-contract implementation may resume after this Stage 1A.3 checkpoint. This is not production release clearance: Zod security disposition, Vitest advisory disposition, browser typography review, and authenticated workflow acceptance remain separate gates. No production database, deployment, or API changes were made.
