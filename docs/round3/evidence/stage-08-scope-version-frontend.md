# Stage 8 — Scope Version Intelligence frontend

## Repository provenance and discrepancy

The requested starting HEAD (`256ae57e123e93038c2f257516a2ddbe9412e83f`) was not present in this checkout. Actual branch was `arena/f32e8f5e-briefready` at `9a63ae52a3347dab87daacf5c28de34052d339c0` (grafted `main`) with extensive uncommitted Round 3 implementation changes, including the Stage 7 baseline services, routes, migration, docs and tests. Those changes were inspected and preserved. Stage 8 edits are mixed into this working tree; final commits and status will be reported explicitly. No reset, clean, branch switch, push, merge, deployment or production access was performed.

## Components and integration

`src/components/projects/versions/VersionsTab.tsx` is mounted inside the existing `ProjectWorkspace` under the new `?tab=versions` navigation item. Existing workspace shell, project identity, theme tokens, navigation and tab behavior remain in use. It fetches `listBaselines` only while Versions is active, shows loading/error/empty/loaded/refreshing states, preserves stable UUID selection across refresh, and resets state on project remount/switch.

The tab consumes the frozen schemas and typed `request()` transport for list and compare. Baseline creation runs through the existing `useProject.mutate` single-write coordination, extended with a `createBaseline` operation that returns the authoritative `BaselineSummary` without changing the job snapshot or revisions. Creation sends only expected revisions, label and acknowledgement. `model.ts` centralizes canonical inclusion eligibility, preparation fingerprints, the exact typed create payload, 20-record UI guidance, response-derived counts and comparison freshness checks.

The accessible native dialog has an editable schema-validated label, current scope/document revisions, compiler verdict, included count, blockers, warnings and pending candidate count. It makes acknowledgement explicit and unchecked. Preparation is bound to job identity, both revisions and a fingerprint of unresolved conditions; stale preparations cannot submit. Duplicate/revision conflicts refresh and require renewed preparation. Ambiguous outcomes are never retried automatically: history is refreshed, a matching persisted baseline is selected if found, and a new attempt requires a separate explicit checkbox after successful history refresh proves no matching revision pair is present. A confirmed create followed by list-refresh failure remains represented by its authoritative returned summary.

Comparisons are always server-generated. The workspace displays backend counts and classifications; it does not compute requirement or test diffs. It presents added/modified/removed requirements, actual `changedFields`, before/after modified values, pendingCurrent separately, provenance-only changes without inventing historical quotes, actual test flags and redacted TestViews, current verdict/diagnostics, presentationChanged, and the server's potentialScopeExpansion warning. Revision, selected-baseline and request-generation checks prevent stale/out-of-order responses from being shown as current. Changes link to existing Compile/Questions workflows.

## Automated verification

Added pure presentation-model tests for canonical eligibility, acknowledgement conditions, baseline limit, response-derived counts, no false expansion from pending/modified-only changes, revision-bound preparation, exact request fields and stale comparison invalidation. Existing Stage 7 baseline diff/route tests remain in the suite. No new testing framework or production mock data was added.

Component/browser interaction tests are limited by the checkout's existing Vitest setup (no DOM testing library or browser runner configured). Added 5 focused pure frontend model tests; the actual Versions view has not been browser-driven and no screenshots are claimed. Responsive layout uses the existing horizontally scrollable workspace navigation, responsive grids and mobile-stacked comparison values, but visual checks at 360/768/1024/1440px and light/dark theme remain release verification.

Final local verification: `npm run lint` passed with zero warnings; `npm run typecheck`, `npm run check:contract`, `node scripts/check-offline.cjs`, and `npm run build` passed. `npm run test:contract` passed 23 files / 164 tests (159 prior-stage suite plus 5 new Versions model tests). Both audit commands reported zero vulnerabilities. `git diff --check` and cached diff check passed before staging.

## Security, lifecycle and outstanding gates

No direct browser database access, raw snapshot fetch, client-side classification, fabricated history, baseline deletion/editing, or new API/database contract was introduced. The existing authenticated route wrapper and typed API transport stay authoritative. `useProject` serializes baseline creation with project writes and uses its ambiguous-write recovery/blocking lifecycle.

Disposable PostgreSQL behavior and live authenticated end-to-end acceptance were not tested. Browser, mobile, keyboard/screen-reader, dark-theme and screenshots remain unverified. Stage 9 should validate full cross-feature navigation and the integrated conversation → review → compile → baseline → amend → compare → export flow against authorized disposable infrastructure, without using production data.
