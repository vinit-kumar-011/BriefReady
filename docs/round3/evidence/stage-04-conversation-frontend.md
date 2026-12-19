# Stage 4 — Conversation Intelligence frontend evidence

Status: implemented with focused local verification; release/browser/provider/database gates remain unverified. No production data was accessed. Branch: `arena/f32e8f5e-briefready`.

## Delivered

- Added a one-image local JPEG/PNG workflow in the Sources workspace. It validates MIME, non-empty size up to 2 MiB, readability, 4096-pixel maximum edge, and 12-million-pixel limit; it does not resize, compress, or persist the screenshot. Object URLs are revoked when replaced/unmounted.
- Requires explicit consent before calling Stage 3 `extractConversation` through the typed API client. The interface explains provider submission and limits of app control over provider processing/retention. Results are checked with the strict `TranscriptDraft` contract.
- Presents draft segments in order with uncertainty notices and editable text/speaker, reorder, delete, split, and merge controls. Stable local IDs key edits; edits reset attestation. Segment count/text constraints are enforced and no text is silently truncated. Import requires a separate attestation and calls `importConversation` once.
- Extended canonical `useProject` mutation handling to consume `ImportedConversation.job` and IDs with existing write serialization, request sequencing, project-identity checks, and ambiguous-outcome reconciliation. Import does not confirm scope or invoke compilation.
- Kept the existing paste workflow and restricted saved-source compilation controls to the explicitly selected source with `speaker === 'client'`; unknown/freelancer sources cannot be compiled through these controls.
- Added two unit tests for frontend image metadata/size and dimension boundaries.

## Verification run (local checkout)

- `npm run typecheck` — passed.
- `npm run check:contract` — passed.
- `npm run test:contract` — passed, 14 files / 112 tests.
- `node scripts/check-offline.cjs` — passed: 14 TypeScript syntax files, 34 executable invariant checks, 6 SQL/RLS checks, 17 endpoint registry/document checks, 10 RPC parameter checks. Script explicitly did not execute PostgreSQL or Zod runtime.
- `npm run lint` — passed with one Next.js advisory for the local `blob:` image preview using `<img>`; zero errors.
- `npm run build` — passed (run before the final pure validation helper and test were added; typecheck, lint, offline, and test suites were rerun after those changes, but build was not rerun afterward).

## Not verified / limitations

- No live browser automation or manual browser workflow was run. Responsive visual behavior, keyboard-only interaction, and light/dark themes have not been assessed in a browser; no screenshots are claimed.
- No authenticated live API, configured Gemini extraction, real database persistence/reload, two-account security, or provider-retention check was run. These remain release gates as detailed in `docs/round3/04-acceptance-gates.md` and Stage 3 evidence.
- Frontend tests cover pure file validation only; component interaction, stale async response behavior, mutation ambiguity, transcript editing edge cases, and import source-selection outcomes are not exercised by browser/component tests. Existing backend contract/service/route tests remain mocked/local evidence, not live integration.
- No image data is saved by this feature; provider behavior after explicit extraction consent depends on provider configuration and terms.
