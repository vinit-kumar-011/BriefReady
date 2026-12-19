# Stage 6B — Stable-ID amendment and clarification safety

## Status and scope

Implementation started from `942502723092f71d85ff09aaee1a0c2b8483b77e` on `arena/f32e8f5e-briefready`. Scope is limited to the `reviewRequirement` extension, its existing workspace review UI, and stale guided-publication preview protection. No baseline route/comparison work, operation, migration, table, column, RPC, or requirement-history store was introduced.

## Command contract and material change rules

The existing strict `reviewRequirement` branch now accepts optional `category: Category` and `amendment: z.literal(true)`. All existing fields and expected-scope-revision behavior remain. Material comparison is deterministic: trimmed title/description, exact category/featureKey/conflict, and boundary flags compared as a sorted set. Evidence-only, status-only, disposition-only and normalized no-op changes do not require amendment authorization. A previously reviewed record with a material change requires the literal marker; a marker without a material change (or on an unreviewed candidate) is rejected. Strict unknown-key rejection remains.

The contract version and operation registry are unchanged. Existing non-amendment shapes remain accepted when they make no material change to an already-reviewed record. This is not fully behavior-compatible: reviewed material edits that were previously accepted without a marker are intentionally rejected. Updated servers accept the optional additions; older strict servers reject requests containing them.

## Authorization, review, evidence, identity

`reviewRequirement` remains the authenticated owner-authorized patch action, uses the target existing requirement UUID and exact expected scope revision, and validates the proposed fields. `amendment: true` represents explicit owner command intent; it is not cryptographic proof that the UI was read. The amendment form requires a separate confirmation that the revised requirement reflects intended scope and selected evidence. Confirmation identity is tied to job, revision, target record, proposed material fields and evidence; changes invalidate it, and closing/unmounting the form resets it.

Evidence continues to require exact source ID/span/quote validation. Confirmed/included requirements continue to require reviewed client-attributed evidence and unambiguous evidence. UI copy makes clear that reviewed attribution is not automatic proof of semantic entailment; the owner must assess whether the cited passage supports the revision. Historical sources are never rewritten; no AI candidate is automatically converted to an amendment. Confirmed amended state must satisfy existing invariants. An owner may instead explicitly select existing unclear/undecided/excluded state when confirmation requirements are not met; no new lifecycle state was added.

The command spreads and updates the existing record, preserving its UUID and unrelated state. It does not accept browser-supplied JobState or mutate compiler-managed tests/decisions. The existing pipeline calls `deriveTests`, `assertState`, `assertAppendOnlySources`, canonical compile validation in patch service, and the revision-checked `rpcApplyScope` transaction. This increments scope revision for a changed state, so prior-revision questionnaire responses remain stale under existing rules; no automatic revoke/accept behavior was added.

## Dependency signature assessment

Inspected `src/lib/contracts/templates.ts` `sig` and `deriveTests`. Requirement-specific `generic.done`/quantity signatures use that requirement's identity, text, category, feature key, sorted flags and evidence. Deliverable checks use included deliverables. Date/content/budget/support/reference/responsibility checks include requirements selected by their relevant category/flag predicates. Booking checks use included booking requirements; payment checks use payment/booking sets and payment choice. No blanket all-requirements signature was added. A changed included booking requirement therefore reopens relevant tests whose existing signatures change; unchanged-signature resolved tests remain preserved by `deriveTests`. Compiler-managed decisions are not touched directly by the amendment command. The compiler still does not infer semantic contradictions between descriptions; conflict remains an owner-reviewed field.

## UI and clarification safety

`src/components/projects/ScopeDialog.tsx` now exposes “Amend requirement” for a previously reviewed record, includes category among editable fields, shows only changed material fields in a before/after preview, states that the same identity is preserved and prior baselines retain their snapshot, supports existing exact evidence selection, and requires explicit amendment confirmation. Initial review/propose/exclude/decision workflows remain on the existing component. The only `reviewRequirement` browser caller was audited there; it does not silently submit the amendment marker for ordinary review.

Guided next-round preparation stores job ID, scope revision, prior questionnaire ID, selected stable test IDs, authoritative plan identity and response lifecycle identity. It invalidates when current job/plan/selection identity changes. Immediately before `publishNext`, it fetches a fresh plan and verifies selection, eligibility, scope, questionnaire and response identity. A mismatch closes the prepared authorization, explains that the state changed, and requires preparation again. The plan-fetch effect also uses a monotonic request generation plus cleanup guard so late/out-of-order responses cannot overwrite a newer plan. Existing backend validation remains final. Writes are not automatically retried; `useProject` retains its serialized mutation and ambiguity reconciliation behavior. Transient URL flow is unchanged.

## Automated verification

Focused tests added in `tests/amendment-safety.test.ts` and `tests/stage6b-frontend-safety.test.ts` exercise command-level same-ID title/description/category amendments, authorization rejection, disposition and initial-review exceptions, strict schema behavior, stale revisions, invalid targets, exact evidence checks, confirmation requirements, material normalization, canonical affected/unaffected decision behavior, and pure amendment/clarification preparation identity invalidation.

These are repository unit/pure tests, not browser acceptance. A browser tool/live authenticated project was not used; light/dark, mobile, keyboard, and visual browser behavior remain unverified. No live database or PostgreSQL execution was performed. Persistence is unchanged and the existing JSON state plus `br_apply_scope` remain the intended atomic mechanism.

## Final verification results (actual)

- Starting commit: `942502723092f71d85ff09aaee1a0c2b8483b77e`; branch remained `arena/f32e8f5e-briefready`.
- `npm run lint`: passed with zero warnings/errors.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: **19 files, 149 tests passed** (baseline 136 retained, plus 13 new tests across two files).
- `node scripts/check-offline.cjs`: passed — 18 TypeScript syntax transpilations, 34 invariant assertions, 6 SQL table/column/RLS checks, 17 endpoint checks with 3 planned/no-handler operations, 10 RPC signature checks. This does not execute PostgreSQL or runtime Zod.
- `npm run build`: passed after the final code change; production compile/type-check/static generation completed.
- `npm audit --json`: zero vulnerabilities at all severities.
- `npm audit --omit=dev --json`: zero vulnerabilities at all severities.
- `git diff --check` and `git diff --cached --check`: passed before commit.
- Operation inventory remains 14 implemented and 3 planned baseline operations; contract version remains 4.1.2.
- No browser tests, authenticated live workflow, PostgreSQL execution, or database writes were performed. Pure frontend identity/helper tests are not browser acceptance.

## Stage 7 handoff

The mutation workflow can now produce same-ID material changes including category, allowing the existing `SnapshotV1`, `BaselineSummary`, `RequirementChange`, `TestChange`, and `BaselineComparison` contracts to observe modifications against immutable snapshots. Baseline HTTP operations remain planned; no comparison algorithm or Versions workspace was added. Remaining limitations: no automatic semantic contradiction detector, evidence entailment still requires human judgment, dependency correctness follows the current template-specific signatures, and disposable-database/live browser release gates remain outstanding.
