# Stage 10E.0 — Salon demonstration acceptance plan

This is a procedural plan, not a claim that this journey was run. No live AI call, application mutation, public questionnaire publication, database write, or browser acceptance was performed during the Stage 10E.0 audit. Use a separately authorized disposable project/account, not the production Glow Studio record. Never expose a real questionnaire URL/token in recording.

## Preflight (before recording)

1. Ensure the chosen test deployment has verified Supabase/Auth configuration, correct `APP_URL`, Round 2/Round 3 migrations plus `202612180002_adaptive_acceptance_provenance.sql`, Gemini model access/quota, and a working baseline-list GET. The observed baseline-history 500 must be resolved and retested first if the recording includes Version Intelligence.
2. Use a new synthetic salon website project created through the actual UI. Do not seed production fake data or directly insert rows. Keep a separate browser profile/context for the prospective client.
3. Open browser DevTools console/network locally. Confirm no 500s, auth errors, stale project state, or request bodies containing unintended secrets. Do not record tokens, cookies, service credentials, source photos containing personal data, or private error payloads.
4. Keep owner controls visible and narrate that model output is only a candidate; all requirements and decisions require human review.

## Synthetic source conversation (example input, not expected model output)

Use synthetic text such as:

> “Glow Studio needs a website showing salon services, prices, opening hours, and contact details. Visitors should be able to request appointments online. We have not decided whether appointments are confirmed automatically or by staff. Please include a gallery; the salon will supply the photos. We may want gift cards later, but they are not part of the first launch unless we agree. The launch date and budget are still undecided. Do not collect card payments online for the first version.”

This is intentionally explicit about exclusions and uncertainty. Do not assume extraction returns a fixed number/order of requirements or questions. The expected safe behavior is only that the system attempts to produce a bounded, schema-validated draft; the owner must verify exact wording, attribution, quotes/evidence, uncertainty, exclusions, and unsupported suggestions against this text.

## Connected journey

### 1. Conversation Intelligence

1. Create project “Glow Studio — Salon Website” through the app.
2. In Sources, either paste the synthetic text and use **Analyze requirements**, or use a synthetic screenshot and explicitly authorize extraction. For screenshot route, demonstrate browser validation, explicit consent, transcript segments, correcting each speaker, uncertainty notices, and checking every character before attestation.
3. If using screenshot transcript, attest only after manual review and import through the UI. Select an imported segment explicitly attributed to the client; unknown/freelancer transcript segments should not be represented as client statements.
4. Analyze the saved client-attributed source through the app. Review requirements and source-evidence quotes in the ledger; resolve ambiguity and unsupported suggestions manually. Run/inspect compiler output. Do not claim the model automatically confirms scope.
5. If the source text form saves but AI fails, explain the provider failure. Continue only with genuine source material and explicit human-created requirements/evidence through the application; label the AI stage as unavailable, not successful.

### 2. Adaptive Clarification

1. In Compile, resolve reviewable decisions with explicit source attribution/evidence as required. Retain client-owned unresolved decisions for Questions. The existing compiler's canonical test list determines actual eligible questions; do not promise that a particular question will be present.
2. Standard **Prepare questionnaire** is the separate path when there is no non-revoked questionnaire, the owner is writable/current, and client-eligible questions exist. Select up to the contract maximum (3), inspect human wording/options, preview, then explicitly publish only in the disposable demo.
3. Copy the transient public link once. Open it in a separate unauthenticated browser profile. Check that the form loads without freelancer login, answer all required questions, submit once, and show the “Answers received” result. Never claim submission itself accepted or changed scope.
4. Return as the owner, refresh Questions, inspect the submitted response and server impact preview. Explicitly review/accept or reopen through the existing confirmation flow. Acceptance requires current scope and valid server preview; it causes canonical recompilation/revision update. Do not claim every answer is automatically applied.
5. Adaptive replacement is only eligible when the existing current questionnaire is at the current scope revision, its response is accepted or reopened, and the planner returns candidates. Select, review replacement preview, and confirm explicitly. If no candidates/current reviewed response, state that the server correctly disallows replacement; standard publication remains a separate workflow if otherwise eligible.
6. As an optional canonical behavior demonstration, the existing synthetic `tests/bloom-salon.json` service fixture proves in automated tests that an accepted online-booking decision can activate payment checks and permit a next plan. It is test evidence only—not app data, not a guaranteed live result, and not a replacement for a true interactive demo.

### 3. Scope Version Intelligence

1. Before making a material amendment, ensure at least one reviewed, included `feature` or `deliverable` exists. If unresolved compiler/pending scope remains, the baseline flow requires an explicit acknowledgement; preferably make the demo scope clear and acknowledge only what is actually true.
2. Create a working baseline through Versions. It captures current canonical state at scope/document revisions and is explicitly not client approval or contractual sign-off. Confirm it appears in history before proceeding.
3. Make one genuine material amendment to an included requirement (e.g. explicitly add an agreed service/pricing page or revise a deliverable) using the existing requirement amendment confirmation and evidence UI. This must create a new scope revision; do not edit database rows directly.
4. Refresh Versions, select the saved baseline, and request server-generated comparison. Show added/modified/removed requirement lists, pending current items separately, and test flags such as reopened/activated only if the server result actually reports them. Explain “potential scope expansion” is a deterministic signal, not a legal conclusion.
5. If baseline history GET fails, stop the version demo. Show the actual error transparently; do not fabricate baseline history or claim a comparison succeeded.

## Provider-failure fallback

If Gemini is unavailable, source text can still be saved via the real application workflow before an analysis failure. Explain clearly that AI extraction was not demonstrated. Continue with manually entered, source-grounded requirements and existing human review/compile/questionnaire/baseline operations where the live backend supports them. Do not show mock responses, substitute fixture JSON in production, or narrate a model success that did not occur. If the project has no eligible canonical client questions or baseline history service is failing, shorten/alter the journey honestly or postpone recording; do not bypass eligibility.

## Suggested concise recording order

1. Source consent/review and provenance (or clearly disclose provider fallback).
2. Human review in requirements/compiler.
3. Standard questionnaire preparation and preview, explicit publication, separate client-context submit.
4. Owner response impact preview and explicit accept/reopen.
5. Adaptive recommendation and explicit next-round preview only if eligibility is actually true.
6. Baseline capture, material amendment, and real server comparison.

Keep a visible note during recording: **AI output is a proposal; questionnaire receipt is not approval; a baseline is a working snapshot, not client sign-off.**
