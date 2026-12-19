# Stage 1B — Additive shared contracts

## Status

Implementation of the seven approved contracts is complete. This commit contains contract/schema/protocol/test foundations only; no new server route handlers, persistence operations, algorithms, UI, migrations, or database RPCs were added.

## Repository and specification review

- Branch: `arena/f32e8f5e-briefready`.
- Starting commit: `9a63ae52a3347dab87daacf5c28de34052d339c0`.
- Initial working tree was clean. The five frozen Round 3 documents (`00` through `04`) were read from `docs/round3/`; all are present and unchanged from the incorporated foundation documentation.
- Existing baseline: Zod 4.6.7, Vitest 4.1.12, contract version 4.1.2, state/template versions 1, 68 tests. No production database access.

## Contract inventory

All seven new operations are registered with request/result schema mappings and exact status/method/path:

| Operation | Request | Result | Method / path | Success |
|---|---|---|---|---:|
| `extractConversation` | `ExtractConversation` | `TranscriptDraft` | POST `/api/jobs/{id}/conversation/extract` | 200 |
| `importConversation` | `ImportConversation` | `ImportedConversation` | POST `/api/jobs/{id}/conversation/import` | 200 |
| `getClarificationPlan` | `undefined` | `ClarificationPlan` | GET `/api/jobs/{id}/clarification` | 200 |
| `publishNext` | `PublishNext` | existing `PublishResult` | POST `/api/jobs/{id}/questions/next` | 201 |
| `listBaselines` | `undefined` | `BaselineSummary[]` | GET `/api/jobs/{id}/baselines` | 200 |
| `createBaseline` | `CreateBaseline` | `BaselineSummary` | POST `/api/jobs/{id}/baselines` | 201 |
| `compareBaseline` | `CompareBaseline` | `BaselineComparison` | POST `/api/jobs/{id}/baselines/compare` | 200 |

### Conversation Intelligence

Exports `Speaker`, `ReviewedSegment`, `DraftSegment`, `ExtractConversation`, `TranscriptDraft`, `ImportConversation`, `ImportedConversation`, and inferred output types. Speaker reuses `Source.shape.speaker`; segment schemas are strict, nonblank, max 2,000 JS UTF-16 code units; lists require 1–12 segments and max 10,000 combined code units. Consent/attestation are literal `true`. Image MIME is JPEG/PNG only; image data rejects data-URL prefixes, malformed/noncanonical base64 and encoded strings over 2,796,204 characters. Notices are at most five strings of at most 200 characters. Imported source IDs are ordered, UUID-validated, 1–12, and unique. Actual decoding, image inspection, provider execution, transport limits and persistence remain later-stage responsibilities.

### Adaptive Clarification

Exports the exact eight-value `ReasonCode`, `Recommendation`, `RoundSummary`, `ClarificationPlan`, and `PublishNext` plus inferred types. Recommendation reuses strict `Question`, verifies canonical test identity and exact association to its single question test, requires nonempty unique reasons and bounded explanation. Round questionnaire and response states reuse the existing lifecycle enums. Plans allow at most three recommendations. `PublishNext` requires existing questionnaire UUID, 1–3 unique bounded test IDs and literal `confirmReplace: true`. Success returns the existing `PublishResult`; no alternate public questionnaire/result shape was added.

### Scope Version Intelligence

Exports `CreateBaseline`, `BaselineSummary`, `CompareBaseline`, `SnapshotV1`, `RequirementView`, `RequirementChange`, `TestView`, `TestChange`, and `BaselineComparison` plus inferred types. Baseline labels are nonblank/max 80; versions positive; revisions use the existing integer range; counts are nonnegative. SnapshotV1 reuses existing `JobState`, `Presentation`, `Compile`, and canonical job title/ID validators and has literal version 1. It is only an internal schema and is not present in any API result schema.

Requirement views exclude evidence payloads. Changes enforce kind/before/after shape, matching identities, unique changed fields, and for modified records an exact material-field difference list; title/description compare trimmed, boundary flags compare order-insensitively. Test views exclude dependency signatures; test changes enforce matching identities, nonempty unique allowed flags and consistency for observable transitions. `dependency_changed` remains a redacted flag because its source signature is intentionally not exposed. Comparison response is strict and includes all documented current/baseline/diff fields without pricing or readiness scoring.

## Protocol and compatibility

- `ROUTES`, `SUCCESS_STATUS`, `RequestSchemas`, and `ResultSchemas` contain 17 operations (the original ten plus seven new). The generic typed `request()` client derives operation and payload/result types from these registries, so no parallel client implementation was added.
- Existing ten operation paths, methods, request/result schemas and statuses are unchanged. Existing contract matrix remains and now exercises valid request/result envelopes for all 17.
- Contract version remains 4.1.2; success/error envelope schemas, error codes, `STATE_VERSION=1`, `TEMPLATE_VERSION=1`, old public `PublicForm`, compiler, template rules, identities, invariants, database types and migration files were not changed.
- `docs/00-shared-contract.md` has additive route rows, each visibly marked planned and without a handler.

## Planned-operation handling

`PLANNED_OPERATIONS` names exactly the seven R3 operations; `PlannedOperation` and `ImplementedOperation` are derived from the full `Operation` union. This status explicitly distinguishes contract availability from server implementation. No fake routes or response data were added. The offline checker still verifies every registry route against the shared contract documentation and all historic SQL/RPC assertions; new assertions require exactly 17 routes, seven planned/no-handler operations, and ten remaining implemented operations. For each planned route it fails if a `route.ts` appears without removing the planned entry. This mechanism narrows no historical check and must be retired per operation as real handlers are delivered.

## Requirement amendment assessment

Stable-ID amendments are **partially supported today**. `reviewRequirement` locates the existing requirement by UUID and constructs the updated record by spreading the existing object, preserving its `id`. It supports reviewed changes to title, description, status, disposition, feature key, boundary flags and conflict, then applies source evidence checks, `deriveTests`, `assertState`, and revision-checked command handling. `tests/commands.test.ts` already verifies a title amendment retains the identity. AI extraction and `proposeRequirement` create new IDs and are not amendment mechanisms.

Gap: `reviewRequirement` does not accept a `category` field, although Round 3's material comparison set includes category. Therefore a stable-ID category amendment is not currently possible. The smallest future correction is an owner-approved additive field on the existing `reviewRequirement` action (not a new API operation), preserving exact UUID and requiring the existing expected scope revision, reviewed source evidence, client evidence for confirmed/included status, and all existing semantic invariants. This changes a frozen strict request shape and must not be implemented until separately approved. Affected surfaces: `PatchJob` schema/type, `reviewRequirement` application in `commands.ts`, command tests, derived compiler/invariant checks, offline/API compatibility assertions, and G-SV06 acceptance. Category is reported in `RequirementChange` but this Stage 1B schema does not attempt to make the future mutation happen.

## Specification deviations and known risks

- No material shape/status deviations from `01-shared-contract.md` were made. The existing docs checker required updating `docs/00-shared-contract.md` with the seven route rows; this is additive documentation only.
- The existing `Test` schema's ID validator was only a bounded text validator while `assertState` enforces `${jobId}:${requirementId|project}:${templateKey}`. R3 recommendation/test views use a private stricter canonical identity validator and still reuse existing `Question`/`Test` fields; existing operation schemas were not tightened.
- Requirement category amendment is a future architecture gap as described above; no scope command was modified.
- All seven operations remain planned and cannot be called successfully until subsequent server implementation exists.
- Offline checker does not execute PostgreSQL. No database/provider/browser/authenticated live test was run; none was appropriate in this contract-only stage.

## Verification (actual)

- `npm run lint`: passed, zero errors and warnings.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: 8 files, 76 tests passed (previous 68 plus 8 dedicated R3 schema tests; existing 68 remain).
- `node scripts/check-offline.cjs`: passed — 8 TypeScript syntax transpiles, 34 existing invariant checks, 5 SQL/RLS checks, 17 endpoint registry/document checks including 7 planned/no-handler assertions, 8 RPC parameter checks. No PostgreSQL or runtime Zod execution is implied by this script; Vitest exercises the actual schemas.
- `npm run build`: passed; production compilation, TypeScript, static generation and existing routes completed.
- `npm audit --json`: passed, 0 vulnerabilities (info/low/moderate/high/critical all zero).
- `npm audit --omit=dev --json`: passed, 0 vulnerabilities (info/low/moderate/high/critical all zero). No dependencies or lockfiles changed in Stage 1B.
- `git diff --check`: passed in the final verification sequence.

## Stage 2 handoff

Persistence implementation should consume the existing inferred contract types directly:

- `SnapshotV1` for server-validated immutable snapshot JSON (must also apply ownership, revision coherence, state invariants, size and compiler checks outside the schema).
- `CreateBaseline` as validated caller input; `BaselineSummary` as private list/create result; `CompareBaseline` as comparison request; `BaselineComparison` as read-only response.
- `ImportedConversation` is the canonical job plus ordered source UUIDs after atomic append; request/draft contracts are `ImportConversation`, `ExtractConversation`, and `TranscriptDraft`.
- `ClarificationPlan`, `RoundSummary`, `Recommendation`, and `PublishNext`; publication result remains `PublishResult`.
- Shared route/request/result unions are available through `Operation`, `RequestFor<K>`, and `ResultFor<K>`. The seven names remain in `PLANNED_OPERATIONS` until actual server handlers are implemented.

No server persistence responsibility is complete by this Stage 1B commit.
