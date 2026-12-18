# BriefReady Round 3 — master specification
Status: contract-freeze candidate, not implementation evidence.
Base: main 9a63ae52a3347dab87daacf5c28de34052d339c0 (Round 2 integration + stacked marketing carousel).
Objective: a demonstrable capture → review → compile → clarify → baseline → compare → export lifecycle.

## P0 only: three judging commitments
| ID | Feature | Minimum result |
| --- | --- | --- |
| R3-CI | Conversation Intelligence | One JPEG/PNG screenshot → structured transcript draft → edited/attested speaker-labelled messages → immutable existing source records → real compiler analysis. |
| R3-AC | Adaptive Clarification | Two successive client questionnaires; actual accepted decision activates or deactivates canonical tests; show ordered round history, reason for follow-up and guided next publication. |
| R3-SV | Scope Version Intelligence | Save immutable reviewed working baseline, append new evidence, review/recompile, compare against selected baseline, display added/modified/removed included requirements, pending additions, constraints, and changed tests. |

## Binding preservation rules
- Keep Next.js App Router, TypeScript, React, Tailwind, Supabase and existing Gemini integration. Reuse protected topbar, theme tokens, typed client, Sources/Compile/Questions/Brief pages; add a Versions tab. No sidebar restoration or marketing redesign.
- Keep all ten existing v4.1.2 endpoint contracts, 18 template keys, verdicts, strict source/evidence invariants, stable requirement/test identities, JSON state version 1 and public question format. Add seven typed operations without changing old envelopes. Separate migration only. No changes to production database until reviewed staging gates pass.
- AI only creates untrusted suggestions and transcript drafts. Explicit freelancer attestation is necessary; a link respondent is not an authenticated client. Never auto-confirm requirements, assign a speaker as fact or silently apply a response.
- Never use fixture data as a live fallback. Do not log images, transcript content, source text, credentials, token hashes or URLs with tokens. Use anonymized synthetic demo screenshots with consent; production data must be appropriately redacted before sending to the AI provider.
- Every write uses session owner verification, strict schema, same-origin guard, server-derived state, optimistic revision checks and atomic SQL where applicable. Preserve existing request limit for original operations.
- No auto-quotations, market estimates, legal agreement, payment handling, autonomous agents, WhatsApp API integrations or real-time sync. These are outside P0. Dependency visualizer and polished PDF are optional after all gates.

## CI — user journey
Sources tab: choose one screenshot (JPEG/PNG up to 2 MiB decoded); preview locally; explicit disclosure and consent before extraction. AI returns ordered draft segments and suggested speaker (default unknown); user can edit, merge/split within limits, remove irrelevant segments and confirm final text + attribution. An unknown speaker remains unknown, never silently client. Strip empty segments before submission. Import once as a single atomic append of clarification sources (even for an empty project); keep original pasted-text path available and label imported sources accurately. No raw screenshot retained by app; no durable AI draft before owner import. After import, choose a saved client segment and Analyze using existing compile(sourceId); other segments can be analyzed individually within existing rate limit. Never imply one analysis processed all messages. Verified transcript is reviewed transcription, not cryptographic proof of image content. Saved text survives later model failure. If crop/scan is unreadable, show failure and manual text entry; never invent messages.
Acceptance: G-CI01–10.

## AC — user journey
Questions tab: server-derived plan lists current round, publication history, prioritized client-eligible questions and reason codes. Existing response-preview/accept flow unchanged. Show newly activated checks on transition from pre-review to post-review canonical state and reasons derived from current rules after refresh; do not fabricate historic transitions from incomplete event payloads. Unknown/other answers stay unresolved or require manual review. After accepted/dismissed response, offer explicit select/preview/confirm next round; atomic replace of prior terminal questionnaire with new canonical publication, retaining history. One non-revoked link per job; old link invalid after successful replacement. If prior response is absent or still submitted, normal review/revoke flow required; no silent dismissal. No auto-send, no auto-accept. Max 3 questions per publication. Existing manual revoke and publish remain fallback.
Acceptance: G-AC01–10.

## SV — user journey
Versions tab: list snapshots, create labelled working baseline at current revisions, select baseline and compare current canonical scope. Baseline requires at least one verified included feature/deliverable; can contain unresolved items if user explicitly acknowledges, clearly marked as working/failed/warning as applicable. Only owner-reviewed scope record, not legal or client sign-off. Show included membership diff separately from pending/unreviewed candidates. Compare revisions, stable IDs and semantic fields; show changed evidence separately. Changes are potential scope expansion, not price or legal assessment. Never overwrite or restore prior state. User may save a new baseline after review rather than mutate old baseline.
Acceptance: G-SV01–12.

## Milestones / dependency order
0. Confirm team capacity and deadline; collect fresh Round 2 test evidence against baseline before changing it.
1. Review the four sibling docs; agree signatures and integration owner. Contract-freeze PR first.
2. Build pure contract schemas + fixture tests, migration and regenerated DB types. Use disposable DB.
3. In parallel build CI, AC and SV vertical slices from contract anchor. Each branch must compile.
4. Integrate backend before frontend wiring per slice; maintain working text workflow.
5. P0 feature freeze; run all old + new gates against integrated preview; then and only then propose main PR.

## Demonstration (single anonymized synthetic salon scenario)
Screenshot: booking wanted, staff approval mentioned, payment method still open. Import verified client and freelancer segments; analyze relevant client segment, review evidence, confirm booking. Round 1 asks payment preference; client chooses online. Preview then accept, demonstrate payment amount/refund/failure checks become applicable; round 2 asks selected follow-ups; review accepted answers. Save labelled working baseline (show any residual blockers honestly). Append new client request for membership feature; analyze and explicitly review inclusion, compare against baseline and inspect new completion checks. Export updated brief. Show unknown and stale answers do not become confirmed scope. Capture actual results rather than a scripted fake response.

See 01-shared-contract.md, 02-persistence.md, 03-team-execution.md, 04-acceptance-gates.md.
