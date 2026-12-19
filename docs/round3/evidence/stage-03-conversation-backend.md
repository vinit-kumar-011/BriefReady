# Stage 3 — Conversation Intelligence backend

## Status and provenance

**Status: CONDITIONAL PASS.** Both backend operations are implemented and all available automated verification passes. Gemini live execution and database-backed import could not be verified: this workspace has no Gemini configuration (`GEMINI_API_KEY`/`GEMINI_MODEL` absent), no Supabase configuration, and no `psql`, Supabase CLI or container runtime. No production access or writes were attempted. Stage 4 can proceed against the typed API; end-to-end provider/database checks remain pre-release gates.

- Branch: `arena/f32e8f5e-briefready`.
- Starting commit: `980284e` (`docs(round3): record persistence implementation evidence`).
- Stage 1B contracts and Stage 2 persistence adapters are consumed without changing their request/result schemas, database shape, transaction semantics, compiler business rules or contract version.
- At completion `Operation` still contains 17 contracts: 12 implemented, five planned. The newly implemented handlers are removed from `PLANNED_OPERATIONS`; no other planned operation changed.
- No dependency, API key, screenshot, transcript, or fixture-generated runtime fallback was added.

## Implemented operations

| Operation | Route | Request | Result | Runtime |
|---|---|---|---|---|
| `extractConversation` | POST `/api/jobs/[id]/conversation/extract` | `ExtractConversation` | `TranscriptDraft` | Implemented; 200 |
| `importConversation` | POST `/api/jobs/[id]/conversation/import` | `ImportConversation` | `ImportedConversation` | Implemented; 200 |

Both use the shared API route wrapper: contract header, same-origin and JSON checks, authenticated owner, strict request/result schemas, standard envelope/status and `Cache-Control: no-store`. Extraction declares Node-compatible default Next.js runtime (no Edge runtime); explicit `runtime` segment config is incompatible with this repository's `cacheComponents` setting, so the build-verified Node default is used.

## Secure request/body handling

The common `readBoundedJson` now accepts an optional per-route byte limit but defaults to the unchanged `LIMITS.bodyBytes` (65,536). Extraction alone sets 2,900,000 bytes and maps a base64 field over 2,796,204 characters to `PAYLOAD_TOO_LARGE` before schema validation. It rejects an oversized finite declared `Content-Length` early, then counts actual stream bytes and cancels as soon as the limit is crossed before JSON parsing. Missing, small or misleading declared lengths do not bypass the actual stream bound. Chunks are retained only up to the selected limit. Import and every old operation continue using the 64 KiB default.

The shared route wrapper validates contract version, Origin and content type, then verifies authentication. Each new route's `before` hook validates UUID path form and calls owner-filtered `loadOwnedJobRow` before reading the body. Missing, malformed and foreign job IDs yield generic `NOT_FOUND`. The service checks scope revision before AI or persistence work. Extraction requires the schema's literal `consent: true`; import requires literal `attest: true`.

## Image validation

Added server-only `src/lib/ai/image-validation.ts`. It independently enforces canonical base64 alphabet/padding/pad bits, no whitespace or data-URL prefix, encoded maximum 2,796,204 characters, decoded maximum 2 MiB, and declared/actual MIME agreement for JPEG/PNG. Size is calculated before the single bounded decode buffer is allocated.

- PNG: verifies signature, complete 33-byte IHDR prefix, required first-chunk length/type, nonzero dimensions, bit-depth/color-type compatibility, compression/filter methods and interlace value.
- JPEG: verifies SOI, bounds marker traversal to 256 markers, checks marker and segment lengths against the buffer, rejects malformed standalone/SOS-before-frame conditions, locates supported SOF markers, and reads nonzero dimensions and component structure.
- Both: maximum 4096 per dimension and 12,000,000 total pixels.

Tests use small synthetic headers plus one bounded 2 MiB+1 byte fixture. This is **header inspection, not full image decoding**: PNG CRC/IDAT integrity and JPEG entropy/decode integrity are not verified, and a structurally valid header may still contain corrupt image data. No decompression, transformation, disk write, storage bucket or DB image column exists. A provider that rejects such a truncated/corrupt payload is safely mapped to `AI_UNAVAILABLE`; full decoder validation remains an integration hardening option, not a claim made here.

## Gemini multimodal extraction

`extractConversationDraft` extends the existing `src/lib/ai/gemini.ts` integration: it uses the same lazy `GoogleGenAI` client, `GEMINI_API_KEY`, required `GEMINI_MODEL`, SDK retry setting, 20-second abort timeout and safe provider error classification. It sends only a controlled instruction plus the validated image using `contents[].parts[]` with `inlineData.mimeType` and original canonical base64. It does not include job state, source text, identity, token or credential data. There is one provider call and no application retry.

The request uses JSON response mode and a constrained schema for ordered `{speaker,text,uncertain}` segments and notices. The system instruction treats screenshot contents as untrusted data, forbids following embedded commands, tool/external access, revealing instructions or mutations, prohibits left/right speaker inference, and directs the model not to invent unreadable text. Uncertain speaker/text must be marked; unsupported attribution is `unknown`.

Provider output is independently parsed as JSON, validated against strict `TranscriptDraft`-related Zod schemas and the server attaches the revision read before the call; the model cannot choose it. It rejects rather than truncates malformed, >12 segment, >2,000 UTF-16-per-segment, >10,000 combined, blank, invalid speaker, excess notice or oversized provider output. It never fabricates a transcript. Safe logs contain only provider error class/code, attempt and elapsed time; raw request, base64, provider output and transcript are not logged. Errors map to a sanitized existing `AI_UNAVAILABLE` message saying no image/transcript was saved and suggesting a clearer/smaller screenshot or manual text entry. External provider retention is not asserted to be disabled.

The provider integration path is real, not a production mock. The tests mock the SDK only within tests. Actual configured model multimodal/structured-output support was not live-verified because the provider environment is absent; it remains a release gate.

## Extraction consistency, ownership and rate limit

Service sequence: owner-filtered row read → expected scope revision check → canonical state parse → shared `limitAi(ownerId)` → bounded image validation → one Gemini call → owner-filtered row re-read → revision recheck → strict draft return. A changed scope returns `ANALYSIS_STALE` with current revisions and no draft. A deleted or newly foreign/missing job returns generic `NOT_FOUND`. No state, source, revision, event, questionnaire or baseline is mutated by extraction. The existing owner-level limit (five AI calls per sixty seconds, shared with compile) is used; it fails closed and is applied before image decoding/provider invocation. There is no separate image-specific bypass bucket.

## Reviewed transcript import and persistence

`importReviewedConversation` strictly parses the existing `ImportConversation`, verifies owned job and expected scope revision, and parses canonical JobState. For each submitted segment it creates a fresh server UUID, exact submitted text, supplied speaker, `kind: clarification`, `reviewed: true`, and server ISO timestamp; it does not create `responseId`. Array order is retained. It appends all sources together, runs existing `referenceCompiler.deriveTests`, `JobState`, `assertState`, `assertAppendOnlySources`, and `Compile` validation, then calls existing `rpcApplyScope` once with `eventType: source_added`, `compiled: true`, and the original expected revision. The existing `br_apply_scope` is the atomic job-locked commit; successful batch has one scope revision increment, no document revision update, and established questionnaire staleness behavior. No per-segment transaction/retry, conversation table, image persistence, auto-analysis, requirement confirmation or AI call is introduced.

After the one write, it reloads canonical `JobDTO` and validates `ImportedConversation` with ordered imported UUIDs. Revision conflict and not-found remain existing errors; unknown write failures map to `SOURCE_SAVE_FAILED` without retry. If a write result is ambiguous, clients must refetch and inspect sources rather than resubmit automatically. Existing original paste-source behavior is untouched.

Imported source IDs are valid inputs to the unchanged compile request union `{sourceId, expectedScopeRevision}`. Stage 4 should invoke the existing `compile` operation only after the owner explicitly selects a saved client-attributed source; the existing compile path loads that source, runs Gemini extraction, and applies the existing evidence matching, unreviewed candidate creation, deriveTests, state and compiler invariants. Do not automatically analyze all imported messages. Existing speaker/evidence and Assumption Firewall rules remain responsible for preventing unknown/freelancer text from becoming client-confirmed scope.

## Tests and verification

The final suite has **110 passing tests in 13 files**; the prior 86 tests remain, with 24 new conversation tests across image inspection (7), Gemini request/output (4), service/import (7), and route/security behavior (6). The test layers are distinct:

- Real local image header/base64/size validation against synthetic PNG/JPEG and malformed inputs.
- Mocked Gemini SDK verifies configured model selection, inline MIME/base64, schema, prompt safeguards, server-owned revision, invalid/oversized provider output, one-call behavior, timeout/auth/quota/config error mapping, and metadata-only logs.
- Mocked service/repository tests verify read-only extraction, shared rate limit, stale recheck, single atomic `rpcApplyScope` forwarding, ordered clarification source construction, existing source prefix, no automatic requirement change/provider call, attestation/ownership/revision rejection, no retry and compile sourceId contract compatibility.
- Mocked route tests verify origin/content-type/auth/ownership ordering, generic 404, status/envelope, extraction body >64 KiB succeeds under route override, and import uses the normal route body limit. `readBoundedJson` tests cover missing, oversized and misleading Content-Length with actual byte counting.
- These mocks do not prove live Auth, Postgres transaction semantics, Gemini availability, model compatibility, provider retention, browser behavior or persistence after reload.

Final commands:

- `npm run lint`: passed; zero errors/warnings.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: passed, **110/110 tests, 13/13 files**.
- `node scripts/check-offline.cjs`: passed — 14 TypeScript syntax transpiles, 34 executable invariants, six historical/R3 SQL table-column/RLS checks, 17 operation registry/document checks (five planned/no-handler assertions), 10 RPC checks, and route/extraction body-limit assertions. It does not execute PostgreSQL or Zod runtime.
- `npm run build`: passed; output includes both `/api/jobs/[id]/conversation/extract` and `/api/jobs/[id]/conversation/import` plus previous routes.
- `npm audit --json`: passed; 0 vulnerabilities across all severities.
- `npm audit --omit=dev --json`: passed; 0 vulnerabilities across all severities.
- `git diff --check`: passed.

No live provider call was attempted because model/key configuration is absent. No database-backed import/reload or browser workflow was attempted because Supabase configuration and disposable database are absent. No production database changes occurred.

## Remaining planned operations

1. `getClarificationPlan`
2. `publishNext`
3. `listBaselines`
4. `createBaseline`
5. `compareBaseline`

## Stage 4 frontend handoff

Use the existing typed client; no new client abstraction is required:

- `request('extractConversation', { id: jobId }, { expectedScopeRevision, mimeType, imageBase64, consent: true }): Promise<TranscriptDraft>`
- `request('importConversation', { id: jobId }, { expectedScopeRevision, segments: ReviewedSegment[], attest: true }): Promise<ImportedConversation>`

`TranscriptDraft` contains the server-confirmed `scopeRevision`, ordered segments `{speaker:'client'|'freelancer'|'unknown', text, uncertain}`, and at most five bounded notices. Keep image local; preview locally and ask explicit consent before extraction. Let the freelancer review/edit/delete/attribute each segment and explicitly attest before import. Preserve the unsaved draft on failure; do not claim screenshot content is verified. Import yields the canonical updated `job` plus ordered `importedSourceIds`. After import, show saved sources and let the owner choose an eligible client source for the existing typed call `request('compile', {id: jobId}, {sourceId, expectedScopeRevision: imported.job.scopeRevision})`; do not fan out across sources or auto-confirm extracted candidates.

Expected existing errors include: `UNAUTHORIZED` (401), generic `NOT_FOUND` (404), `VALIDATION_ERROR` (400), `PAYLOAD_TOO_LARGE` (413), `RATE_LIMITED` (429 with Retry-After), `REVISION_CONFLICT` / `ANALYSIS_STALE` (409 with owner-only current revision metadata), `AI_UNAVAILABLE` (502, no draft saved), `SOURCE_SAVE_FAILED` / `TEMPORARY_UNAVAILABLE` (503). On an ambiguous import error refetch the job and inspect its saved sources before any user-initiated retry.

## Remaining risks and final declaration

Stage 3 backend implementation is complete for development and Stage 4 can proceed against the shipped routes/contracts. Status remains conditional until an authorized synthetic screenshot is tested with the actual configured multimodal model, the import is committed/reloaded against a disposable database, and the owner-authenticated browser workflow is exercised. Header inspection is not full decoding. The prior Stage 2 migration/transaction tests are also still pending and must be completed in a disposable DB before release. No frontend implementation is included here.
