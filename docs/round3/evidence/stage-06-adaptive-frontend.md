# Stage 6 — Adaptive clarification frontend evidence

## Implementation

The Questions workspace now requests the typed Stage 5 `getClarificationPlan` projection and displays backend-ordered round history, recommendation explanations, blocking status, question options, and selected stable test IDs (maximum three). A review step presents the exact scope revision, prior questionnaire identity, and selected recommendation details before the explicit confirmation submits `publishNext` with `confirmReplace: true`. The operation uses the existing `useProject` serialized mutation lifecycle; the authoritative returned JobDTO updates the project and the raw newly-issued URL stays in the existing transient share-link state.

First-round publication, manual revoke, response review, and questionnaire history remain available. Plan reads are refreshed when authoritative job state changes and after next-round publication, with an effect cleanup guard against late results.

## Verification

- `npm run typecheck`: passed.
- `npm run test:contract`: passed, 136 tests across 17 files.
- Live browser, authenticated project, live database, and two-round acceptance were not performed. The tests are automated repository tests, not live acceptance evidence.
