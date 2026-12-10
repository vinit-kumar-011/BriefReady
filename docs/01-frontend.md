# 01 / Frontend handoff — Sneha + Vinit

## Start now
Use one Next.js project, React/TypeScript, Tailwind and shadcn/ui. Work on `feat/workspace` and `feat/questionnaire`; share layouts/component styles. Read shared contract, `schemas.ts`, `protocol.ts`, fixture and API client. Build fixture mode intentionally, visible **SYNTHETIC FIXTURE — not live AI** banner; no silent substitution when live API fails. Switch transport to actual API for release. Never import templates/reference compiler, SQL types or server secrets into browser. Auth SDK only for sign-in/sign-out; all job data via request().

| Screen | Read | Action / behavior |
|---|---|---|
| /login | Supabase Auth | Email/password sign-in, errors, safe redirect. Prepare test accounts. |
| /dashboard | listJobs | Empty/list/error, JobSummary.verdict/pendingResponse; create or open. |
| /jobs/new | none | Create title only; navigate to Sources with unsaved pasted text in memory, then compile. If save fails, keep job and entered text. |
| /jobs/[id] Overview | getJob | Job title, verdict, short ID first 8 UUID chars (display only), event list, manual refresh. |
| Sources | Job.state.sources | Original text immutable, appendClarification with speaker and explicit attribution attestation. |
| Compile | state, compile | Analyze/Retry, candidate review, evidence highlighting, Missing tests, blocker action links, unsupported list, boundary review. |
| Questions | compile.nextQuestions, state.tests, questionnaires, responses | Fixed questions, select up to 3, publish, copy URL once, manual refresh, review preview, Accept/Dismiss, revoke. |
| Brief | compile.brief, presentation | Structured draft/proposal edits, pending/exclusions, checklist, safe reply and selectable/copyable text even Failed. |
| /q/[token] | getQuestionnaire | Public responsive form, submit, receipt/duplicate/unavailable. No private navigation. |

## Interaction contract
Use typed calls, e.g. `request('getJob',{id},undefined)`; `request('compile',{id},{text,expectedScopeRevision:job.scopeRevision})`; `request('publish',{id},{expectedScopeRevision:job.scopeRevision,selectedTestIds:[test.id]})`. On publish replace state with `result.job`, show `result.url` immediately in memory, copy and warn it cannot be recovered. All other owner mutations return canonical JobDTO. Public submit returns receipt. Do not use direct fetch unless through API client; do not invent alternative DTO. UI only displays backend-computed state, effectiveTestStates, reviewPreview, diagnostics. No frontend severity, option mapping, evidence promotion or verdict logic.

- New source: one original per job. If original already exists, further text must be explicitly appended as clarification then optionally analyzed by sourceId. Analyze = model call; refresh = getJob only. No accidental model call on page load. On failure preserve source; refetch and use savedSourceId and current revision. Spinner/status labels not fake progress. Never silently duplicate source.
- Ledger: candidate initially unclear/undecided even if quote matches. Display `evidenceCandidates` spans and `evidenceAmbiguous`; choose exact candidate (or manually select original substring for manual candidate) and send Evidence {sourceId,quote,start,end}. Use JS UTF-16 `.slice(start,end)` only; original text remains unchanged. Show explicit review checkbox with status/disposition, supported feature tag, boundary flags and conflict. No confirmation from a clicked quote alone. Source text escaped; no HTML injection. Missing is projection of active unresolved tests; not fabricated rows.
- Draft edit: title/order -> editPresentation with expectedDocRevision. Add proposal -> proposeRequirement; edit existing title/description and disposition through reviewRequirement; evidence needed for confirmed inclusion. For zero requirements allow new manual unreviewed proposal plus source picker. Show draft even if empty/failed, with pending placeholder. Never allow freeform replacement of confirmed text.
- Tests: render active/inactive, blocking, owner and effective state as supplied. For manual resolution, pick reviewed source and exact answer span/text; use canonical option ID from backend-provided question options when choice; null for text. Freelancer-only provider choice is internal. UI can obtain options for every active test from `compile.manualQuestions` field; no locally invented labels. Reopen previously resolved test using reopenTest, not response review.
- Questionnaire: fixed one test per question. Public render by `kind`, `option.semantics`, `requiresText`; text input and Not sure shortcut sends text `Not sure`. Submit exactly one answer per question; keep local choices if 400. Accept only when submitted/nonstale; show preview including future blockers before accept. Dismiss submission maps to review action `reopen`. A lost URL requires revoke and republish. Warn scope edits invalidate pending link. Display per-answer result after review, not blanket resolution.
- Public form: no source details, no third-party embeds, no analytics; mobile layout and keyboard accessible labels, focus and error messages; aim 44px touch target. Generic unavailable on 404; thank-you on ALREADY_SUBMITTED 409. No automated re-submit. Polling/Realtime deferred; manual Refresh in owner workspace.
- Errors: follow shared error table. Protocol mismatch blocks integration (no `any` cast). On 409 refetch and keep proposal pending in memory, require human retry. On 401 login safely. On 429 respect retry delay. On clipboard failure show selectable text. No optimistic confirmation.

## Deliverable gates
Before backend ready: fixture displays initial/published/submitted/accepted with same components. On live integration verify multiple jobs, real API responses, auth isolation, exact highlighting, client phone form, preview and acceptance, manual fallback, draft/copy. Vinit assists workspace and AI integration. No UI redesign after h48.
