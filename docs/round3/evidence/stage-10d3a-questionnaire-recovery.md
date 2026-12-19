# Stage 10D.3A — Questionnaire Functional Recovery

## Verdict

**CONDITIONAL PASS.** A source-confirmed native-dialog lifecycle defect was repaired; adaptive recommendation identifiers and disabled-state explanations were improved; seven new focused automated tests and all required gates pass. Real browser interaction remains unverified because this environment has no browser executable or DOM/browser test framework. No backend changes or real questionnaire writes were made.

## Initial repository state

- Branch: `arena/f32e8f5e-briefready` (active).
- Starting HEAD: `62107efb2f2bcb6af481e07016a89438764d47d4` (Stage 10D.4 commit already present on the branch).
- Starting worktree: clean.
- Remote: `origin` points to `https://github.com/vinit-kumar-011/BriefReady.git`; remote branch HEAD matched starting HEAD.
- Relevant recent commits include D.3B `94f89d1` and D.4 `62107ef`.
- No repo-level `AGENTS.md` was found. No Playwright, Puppeteer, React Testing Library, Chromium, Chrome, or Firefox was available. Existing verification uses Vitest; package scripts include lint, typecheck, contract check/test, and build. The offline checker is `node scripts/check-offline.cjs`.
- Reviewed master specification, shared contract, acceptance gates, D.1 audit, D.2 design-system report, D.3/D.3B evidence, and Stage 5/6 clarification evidence. Working tree had no unrelated edits to preserve.

## Reported issue and investigation result

The owner reported a visually enabled **Questions → Prepare questionnaire** control which did not produce the expected dialog, plus the Adaptive Clarification status “The compiler does not currently allow another round.” The given Glow Studio project values and identifying information were not copied into tests or committed evidence.

### Source-traced click lifecycle

`QuestionsTab` derives standard eligibility independently: writable project, no non-revoked questionnaire, and at least one client-eligible item. Its button is an explicit `type="button"`; activation sets local `preparing` state. `PrepareQuestionnaireDialog` renders when that state is true. The shared `Modal` mounts a native `<dialog>` and calls `showModal()` from an effect.

The shared Modal's previous effect cleanup called `dialog.close()`. In the development effect-replay lifecycle used by React Strict Mode, that cleanup could close the just-opened dialog. Native `close()` queues a `close` event; Modal's `onClose` handler then reset the parent's `preparing` state. The result is an immediate dismiss/remount race consistent with the reported “enabled click, no lasting dialog” symptom. The final application in this checkout is Next.js App Router; strict effect replay is a development-mode concern. The source mechanism is established; a real-browser console/page-exception capture was unavailable, so the reported individual click was not reproduced in a browser.

The modal correction is intentionally narrow: keep the idempotent `showModal()` setup, do not call `close()` during effect cleanup, and let native dismissal/user close dispatch continue through the existing `onClose` path. This also protects all consumers of this shared questions Modal. The automated test exercises repeated setup idempotence using a fake dialog controller; it is not a DOM/browser test.

### Adaptive status is separate, not the cause

The planner's `canPublishNext` is server-derived. Stage 5 source/evidence and `src/lib/compiler/round3/clarification.ts` establish that it requires a current questionnaire at current scope revision, a response in `accepted` or `reopened` state, and at least one compiler-approved candidate. A revoked questionnaire with no response does not satisfy replacement prerequisites. This does not govern standard preparation, which uses existing client-eligible unresolved questions and normal publish safeguards.

Thus the supplied state (revoked previous questionnaire, no current questionnaire/response, five eligible questions) should permit the **standard preparation dialog** if the loaded project is writable and not stale/busy. Adaptive replacement should remain unavailable. Standard publication still must pass existing server checks and user selection/confirmation.

## Standard versus adaptive eligibility matrix

This matrix states frontend workflow behavior from current source and the authoritative documented backend predicates; it does not replace server authorization or claim live DB execution.

| Scenario | Standard preparation | Adaptive replacement |
|---|---|---|
| No questionnaire history | Available only if writable/current and client-eligible questions exist. | Not available: no current questionnaire to replace. |
| Active questionnaire | Blocked while any non-revoked questionnaire is open. | Not available before a qualifying reviewed response; can be eligible after accepted/reopened response if same revision and candidates exist. |
| Revoked questionnaire without response (reported state) | Available if writable/current and eligible questions exist. Revoked history itself is not a blocker. | Not available: no current non-revoked questionnaire/response lifecycle to replace. |
| Expired questionnaire | No `expired` questionnaire status exists in the shared contract; do not infer one. Current status is `active`, `answered`, or `revoked`, and standard flow treats non-revoked status as open. | No separate expired case is specified; follows persisted status/response predicates. |
| Submitted response awaiting review | If its questionnaire remains non-revoked, standard is blocked by the open questionnaire. If the old questionnaire has been revoked and eligible decisions remain, standard uses ordinary eligibility. | Blocked; response must first be reviewed. |
| Accepted response | Standard remains blocked if the questionnaire remains non-revoked; after revocation, ordinary standard eligibility applies. | Eligible only if questionnaire remains current/non-revoked, revision matches, and recommendations exist. |
| Reopened/dismissed response | Same standard rule as above; the response state alone does not grant standard publication. | Eligible under the same current questionnaire/revision/candidate rules. |
| No client-eligible questions | Disabled with explicit no-eligible-questions explanation. | No candidates means no replacement. |
| Failed compilation with eligible decisions | Standard dialog is permitted: compiler verdict is not an extra frontend gate. Publication remains server-validated. | Failed verdict alone is not the predicate; current/review/revision/candidate conditions remain authoritative. |
| Read-only project | Disabled with read-only explanation. | Preview/publish action gated by existing `canWrite`; mutation is still validated server-side. |
| Mutation already in progress | Disabled with in-progress explanation. | No publication while busy; the existing `publishNext` guard checks busy/duplicate submission. A local preview is not a mutation. |
| Stale scope/revision | Disabled with stale-snapshot explanation; dialog independently checks opened revision before publishing. | Plan must match current job revision; existing preparation identity/fresh re-read checks remain. |

## Changes implemented

### Functional

- `src/components/projects/questions/Modal.tsx`: removed close-on-effect-cleanup behavior that could queue a native close event during Strict Mode effect replay and clear the parent preparation state.
- `src/lib/brief/native-dialog.ts`: added idempotent `showNativeDialog` setup helper, requiring a connected, currently closed native dialog.
- `src/components/projects/questions/model.ts`: added explicit standard-preparation availability reason selector, adaptive disabled-reason presenter, canonical-wording fallback, and selection normalization/toggle helpers.
- `src/components/projects/questions/PrepareQuestionnaireDialog.tsx`: deduplicates selected IDs, removes obsolete IDs, applies the existing `LIMITS.questions` cap, still allows deselection at the cap, and ensures the dialog's displayed count/preview reflects normalized selection.
- `src/lib/brief/clarification-preparation.ts`: uses the shared `LIMITS.questions` constant for adaptive preparation validation rather than a duplicated maximum.
- No preparation open action publishes, replaces, revokes, mutates scope, or creates a questionnaire. Standard publication is still a separate explicit action after selection and preview. Adaptive flow remains separate and retains its explicit confirmation and fresh plan/job checks.

### Adaptive presentation / identifiers

- `src/components/projects/questions/QuestionsTab.tsx`: recommendation title now prefers the canonical `rec.question.wording`; raw `testId` is available under collapsed “Technical details,” not as the user-facing heading.
- Adaptive preview likewise shows human wording and explanation first. Stable test identifiers remain in state and publication payload; test selection/order is unchanged. Obsolete/missing recommendation presentation falls back to “Clarification question,” never a UUID heading.
- Adaptive disabled text distinguishes no current questionnaire, submitted response needing review, old plan revision, and no compiler-approved candidate. Standard preparation remains independently evaluated.
- Standard disabled controls now expose an inline reason (also associated via `aria-describedby`) for unavailable, stale, busy, rate-limited, temporarily blocked-until-refresh, read-only, open-questionnaire, and no-eligible-question states. No hover-only tooltip was added.

### Lifecycle and safeguards

- Contracts, routes, services, repositories, compiler eligibility, database migrations/functions, authentication, permissions, and questionnaire lifecycle code were not modified.
- `LIMITS.questions` remains the shared source of the maximum.
- Existing scope revision checks, serialized mutation coordination, server publication eligibility, one-time URL handling, adaptive fresh reads, explicit replacement confirmation, and no-automatic-retry behavior remain intact.
- No real questionnaire was published/revoked; no API calls, production data, credentials, or customer identifiers were used for tests.

## Regression tests

Added `tests/questionnaire-preparation-recovery.test.ts` (7 tests):

1. Revoked unanswered history permits standard selection independently of adaptive eligibility.
2. Active questionnaire, no eligible questions, read-only, busy, stale and unavailable reasons remain distinct.
3. Failed compile status does not block standard preparation when otherwise eligible.
4. Adaptive no-current and submitted-response explanations are distinct from standard eligibility.
5. Initial/successive selection, obsolete IDs, duplicate IDs, maximum count and deselection-at-limit behavior.
6. Canonical human wording presentation and fallback without changing stable IDs.
7. Repeated native-dialog effect setup is idempotent (the Strict Mode setup replay regression).

All previous tests were retained. Full suite: **189 tests across 27 files passed** (baseline at prior D.4: 182/182 across 26 files). These are logic/helper tests; no component DOM or browser interactions are claimed.

## Verification results

| Command | Outcome |
|---|---|
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run check:contract` | PASS |
| `npm run test:contract` | PASS — 27 files / 189 tests |
| `node scripts/check-offline.cjs` | PASS — 18 TS syntax checks, 34 invariants, 6 SQL name/RLS checks, 17 endpoint registry/document checks, 10 RPC parameter checks; PostgreSQL/Zod runtime not executed |
| `npm run build` | PASS — optimized Next build, typecheck, static generation and route compilation |
| `git diff --check` | PASS |
| Focused `vitest` | PASS — recovery suite 7 tests; D.6B safety suite 5 tests |

Expected sanitized diagnostic logs from existing negative route/provider tests appeared; no tests failed.

## Browser, visual and accessibility verification

**Not tested in a browser.** No Chromium/Chrome/Firefox executable, Playwright, Puppeteer, or DOM testing library was available. No console capture, page exception, computed visibility, z-index/stacking analysis, focused-element capture, keyboard activation, focus restoration, viewport test, light/dark rendering, screen-reader test, real authenticated project click, or live network behavior was exercised. No screenshot or browser acceptance is claimed.

The selection/dialog logic received **automated logic-test verification**, and the relevant dialog/rendering code received **source inspection** only. Manual checks remain for 320×568, 390×844, 768×1024 and 1440×900; keyboard/mouse opening, focus entry/return, Escape, selection/preview, scroll behavior, and light/dark themes.

## Local manual acceptance (no publication)

Using the owner's existing authenticated local project only, and do not press any publish/revoke/accept action:

1. Open the project’s Questions tab and confirm standard **Prepare questionnaire** is enabled when the previous questionnaire is revoked and eligible questions remain; adaptive replacement should show that no current questionnaire can be replaced.
2. Click **Prepare questionnaire**. Confirm the dialog stays open after initial rendering; check browser console for exceptions. Repeat with keyboard focus and Enter/Space activation.
3. Confirm all eligible question wording and options render, count starts at zero, select/deselect questions, and test that a fourth unselected item cannot be selected once the existing maximum is reached. Preview should remain disabled at zero and enabled for a valid selection; return to selection and confirm it is retained.
4. Close with Cancel, close button, and Escape; confirm the overlay closes and focus returns appropriately. Do not click Publish.
5. Review adaptive recommendations: titles should be natural question text, stable IDs only under Technical details, and the no-current/review-needed explanation should not disable or mislabel standard preparation.
6. Repeat at the listed viewport sizes and in light/dark theme. Do not send the public URL or modify questionnaire history.

## Remaining risks and blockers

- The lifecycle mechanism matching the report is source-confirmed and repaired, but actual browser reproduction remains unconfirmed; this prevents full PASS under the stage criteria.
- The helper test validates repeated native dialog setup but does not execute React rendering, actual queued native close events, focus behavior, or browser layering.
- Full standard and adaptive eligibility still depends on the existing authenticated API/backend snapshot and server checks. Those were inspected but not exercised against a live database.
- No build/dependency/backend work is blocked; remaining blocker is browser environment/acceptance only.
