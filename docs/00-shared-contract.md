# 00 / Shared integration contract — 4.1.2

## Product freeze
BriefReady is a scope safety system: paste client request, extract and review evidence, expose missing decisions and boundaries, publish 1–3 simple questions, review answers, recompile and edit/copy a draft. Four pillars: Requirement Unit Tests, Intelligent Decision Routing, Assumption Firewall, Incremental Recompilation. P0: Auth, persistent jobs, source ledger, Gemini candidates, generic/booking/payment/boundary checks, secure questionnaire, response review, deterministic verdict, tracker, editable brief/checklist/exclusions/copy. P1 only when stable before h48: readiness counts, WhatsApp-ready message, current evidence record, premature deadline warning, additional E-commerce/CMS coverage, reminder copy, suggested project templates. R3: OCR + speaker review, multi-round clarification, scope-version intelligence. No pricing estimates, legal-proof claims, custom agent, autonomous confirmation, Realtime, arbitrary score or proposal generation in R2.

## Canonical connection
Same-origin `/api` only. Frontend calls `request(operation, params, body)` from `src/lib/api-client/index.ts`. Imports `RequestFor`, `ResultFor`, `Job` from schemas. Backend validates all incoming commands and response envelopes through the same runtime schemas. `CONTRACT_VERSION='4.1.2'` (HTTP); `STATE_VERSION=1` (stored JSON format), `TEMPLATE_VERSION=1` (rule meaning). Never combine these. Unsupported persisted state -> 503 UNSUPPORTED_STATE, no overwrite. All operations send `X-BriefReady-Contract: 4.1.2`. Missing/wrong version -> 400 VALIDATION_ERROR, current envelope, UI protocol failure. DB snake_case mapped to camelCase; no raw database rows on wire.

| Operation | Method and route | Request | Success data / status |
|---|---|---|---|
| listJobs | GET /api/jobs | undefined | JobSummary[] / 200 |
| createJob | POST /api/jobs | CreateJob | JobDTO / 201 |
| getJob | GET /api/jobs/[id] | undefined | JobDTO / 200 |
| compile | POST /api/jobs/[id]/compile | CompileRequest | JobDTO / 200 |
| patchJob | PATCH /api/jobs/[id] | PatchJob | JobDTO / 200 |
| publish | POST /api/jobs/[id]/questions | PublishRequest | PublishResult / 201 |
| review | POST /api/jobs/[id]/review | ReviewRequest | JobDTO / 200 |
| revoke | POST /api/jobs/[id]/revoke | RevokeRequest | JobDTO / 200 |
| getQuestionnaire | GET /api/q/[token] | undefined | PublicForm / 200 |
| submitQuestionnaire | POST /api/q/[token] | SubmitRequest | Receipt / 201 |
| extractConversation | POST /api/jobs/[id]/conversation/extract | ExtractConversation | TranscriptDraft / 200 |
| importConversation | POST /api/jobs/[id]/conversation/import | ImportConversation | ImportedConversation / 200 |
| getClarificationPlan | GET /api/jobs/[id]/clarification | undefined | ClarificationPlan / 200 |
| publishNext | POST /api/jobs/[id]/questions/next | PublishNext | PublishResult / 201 |
| listBaselines | GET /api/jobs/[id]/baselines | undefined | BaselineSummary[] / 200 |
| createBaseline | POST /api/jobs/[id]/baselines | CreateBaseline | BaselineSummary / 201 |
| compareBaseline | POST /api/jobs/[id]/baselines/compare | CompareBaseline | BaselineComparison / 200 |

`schemas.ts` enumerates all exact request/data fields. `JobDTO` includes state, presentation, compile, effectiveTestStates, questionnaires[], responses[], events[], reviewPreview; compile includes `manualQuestions` for all active tests, including internal freelancer-only decisions, and `nextQuestions` for the top eligible client questions; list includes JobSummary with pendingResponse. `PublishResult={job,questionnaireId,url}`; raw URL exists only here. `Receipt={responseId,message:'Answers received'}`. PublicForm returns live job title and public questions only. IDs: jobs/requirements/sources/response/questionnaire are UUIDs; test ID is `${jobId}:${requirementId ?? 'project'}:${key}`; question ID is SHA-256 hex of `briefready-question-v1:` + test ID, scoped to publication. Never parse IDs to infer behavior. A question ID is not a bearer token.

Success: `{ok:true,contractVersion:'4.1.2',data}`. Error: `{ok:false,contractVersion:'4.1.2',error:{code,message,...}}`. See Failure for typed optional metadata. No raw DTO or raw SQL errors. Server enforces HTTP status via ERROR_STATUS; frontend branches on code, not message. Network/HTML/version mismatch = transport/protocol error, not successful compilation.

## Error and recovery rules
| Code / status | Required behavior |
|---|---|
| VALIDATION_ERROR / 400 | Optional fieldErrors keyed by dot-separated JSON paths; preserve inputs. |
| UNAUTHORIZED / 401 | Clear owned cached state, preserve unsaved inputs only in current tab memory; login redirect to validated same-origin path. |
| NOT_FOUND / 404 | Inaccessible job or invalid/revoked token; generic text, no leakage. |
| REVISION_CONFLICT / 409 | Return current scope/doc revisions on owned job; refetch and require user review. No auto-retry mutation. |
| STALE_RESPONSE / 409 | Reject acceptance, retain historical response; allow dismiss/reissue. |
| ANALYSIS_STALE / 409 | Discard model output, include savedSourceId/currentScopeRevision; refetch before retry. |
| ALREADY_SUBMITTED / 409 | GET or POST valid non-revoked already-used token; show thank-you/already sent, no additional write. |
| LINK_EXISTS / 409 | One non-revoked questionnaire; show revoke/reissue. |
| INVALID_STATE / 409 | Ineligible test or reviewed response; refetch. |
| PAYLOAD_TOO_LARGE / 413 | Body >65,536 UTF-8 bytes; reject before parsing/LLM. |
| RATE_LIMITED / 429 | retryAfterSeconds and Retry-After header; disable until elapsed. |
| SOURCE_SAVE_FAILED / 503 | Source not saved (or outcome unknown); refetch first, retry text only if absent. |
| AI_UNAVAILABLE / 502 | Source already saved; include savedSourceId/currentScopeRevision, retryable flag. Retry sourceId only if allowed. |
| TEMPORARY_UNAVAILABLE / 503 | DB/limiter unavailable or transient provider failure; if saved include source/revision, retryable true as appropriate. |
| UNSUPPORTED_STATE / 503 | Do not mutate; report incompatible state to team. |
| INTERNAL / 500 | Generic unexpected failure; refetch to resolve ambiguous outcome. |

Limits: source 10,000 UTF-16 code units, title 120, answer 1,000, question 500, option label 200, max 8 options, publication 1..3, raw JSON body max 65,536 bytes. Both character and byte limits apply. Reject blank/oversize; never truncate. Rate windows 60s UTC, durable `br_rate_limit`: 5 AI calls/owner, 30 public reads/IP, 10 submits/IP, 5 submits/token; keys `ai:<owner UUID>`, `qread:<salted ip hash>`, `qsubmit:<salted ip hash>`, `qtoken:<token hash>`. Fail closed 503 when limiter fails; no logging raw tokens or input.

## State and revision contract
- Persisted requirement statuses confirmed/unclear. UI Missing filter is active unresolved tests, not requirement records. Unsupported proposal is separate and never confirmed; use `proposeRequirement` to make an unreviewed candidate, then evidence review. No auto-inclusion from Gemini. Confirmed requires reviewed client-attributed evidence with exact original slice. Included implies confirmed. Excluded may be confirmed or unclear; explicit exclusion distinguish from unsupported suggestion. Unreviewed material conflict blocks; ordinary candidate warning only. Model missing candidates become missing-decision prompts only through existing templates; unsupported suggestions separate; no invented deliverables.
- Test state unresolved/resolved/not_applicable; active iff not not_applicable; inactive means blocking=false and decision=null. Resolved needs reviewed evidence and canonical choice or reviewed text. `submitted` is UI overlay only. `deriveTests` supplies flags, dependencies and stable IDs. Do not derive in UI. A test whose dependency signature changed loses current decision; sources and events stay.
- `scopeRevision` increases for every actual state change (append, review, accepted analysis, material change, resolved test, acceptance). No-op scope updates return unchanged. `docRevision` increases for title/section-order command. Do not change scope revision for publish, submit, revoke or dismiss. Strict revision check for accepting responses; even requirement review can invalidate link. Warn before changing scope while link active. No compatibility merging in R2. `compiledAt` null on create, set at successful committed scope recomputation, not model-only timestamp; GET does not mutate. `updatedAt` tracks scope/doc updates, not questionnaire events. List sort updatedAt desc then id; events newest first (createdAt desc, id desc).
- One non-revoked questionnaire per job. Status active if non-revoked/no response; answered if non-revoked/response exists; revoked if revokedAt non-null. Stale response iff submitted and (revoked or publication scopeRevision differs). Accepted/dismissed history never stale pending. `pendingResponse` true iff any submitted non-stale response. `effectiveTestStates` contains all test IDs; overlay submitted only for current eligible tests whose answer outcome is applied; unknown/other/text remain unresolved. Public GET on non-revoked stale unanswered link may render form; submit stores history, review rejects stale. GET/POST on revoked returns generic 404 even if answered. Duplicate valid link returns 409; do not expose prior answer details.
- Review action `accept` applies all sufficient mapped choices atomically; per-answer outcomes `applied`, `unresolved_unknown`, `needs_manual_review`; source records preserved for every reviewed answer, including unanswered preferences. `reopen` is UI label **Dismiss submission**, submitted -> reopened only; `applicationResults` one `dismissed` per answer, no scope changes. Accepted cannot be reversed via review. Use reopenTest + resolveTest (or resolveTest with new source) for changes. Client link possession is not verified identity; label 'submitted through client link; reviewed by freelancer'.
- `reviewPreview` nullable; for valid submitted response compute projected state using reference compiler on a clone with transient UUIDs/time; never commit preview. Diff test IDs for resolved/activated/deactivated/reopened; verdict and blockers projected. Current verdict unchanged until accept. Review only whole response.

## Draft and questionnaire rules
Brief is derived, never a second editable Markdown store. Draft stays available even Failed/empty. User can propose/edit structured unreviewed requirements with exact evidence picker, and edit title/order. Pending entry text is explicitly not agreed; no independent arbitrary confirmed text. Confirmed checklist from reviewed included deliverables plus accepted mapped online-booking payment; no invented commitments. Scope review uses `reviewRequirement`; manual source input and `resolveTest` use reviewed evidence. Copy includes all sections with pending/exclusions; copy failure shows selectable text. Brief clientQuestions equals compile.nextQuestions; safeReply generated by reference compiler. Only title and the eight enum section keys are cosmetic; headings/format customization deferred. Never derive the verdict from a percentage.

Publish uses `selectedTestIds` only; 1..3 unique IDs of active unresolved client/both tests. `questionFor` and `publishQuestion` from templates.ts own wording, options and mappings. Free wording overrides/grouped questions removed in R2. Question list suggests up to 3 by blocking then priority then ID. Text questions require short text; 'Not sure' is explicit text shortcut. Choice options carry semantics and requiresText; `unknown` never resolves, `other` requires text and manual review, canonical value mapped on acceptance. Server validates exact answer set against immutable question snapshot. Only public projection {id,wording,kind,options}; do not return testIds, mappings, tokens, raw client request or owner data. Raw URL returned once; lost link requires revoke then select/publish anew. No expiry in R2.
