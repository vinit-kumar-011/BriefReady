# Controlled integration — BriefReady 4.1.2

Baseline: main d5ceff7fc177547ca629b10c6787e95b1921f808.
Aastha: c46d77dd7763eecdb81d8746cfcaa3572de040af.
Backend/platform: edb06d8a4f08904b7a35b6b33d925ba53287428c.
Sneha: ancestor of main, no unique changes; do not revert main.

Selective integration: preserve the existing Next.js app, shared contracts, API transport,
compiler, AI extraction, job hooks, Tailwind tokens, and freelancer workspace. Add the
backend platform routes/services and public questionnaire shell; connect the form through
the existing request() API client. Add the absent login and compile route. Auth callback
uses a fixed local destination. Do not store or display public bearer tokens in logs.

The smoke transcript is deliberately not copied because it contains a questionnaire URL.
Original source entry assumes the pasted text is the client's own words; extraction
records remain unreviewed. Verify this attribution policy with the handoff.

## Required verification before promoting to main
- npm ci; npm run typecheck; npm run check:contract; npm run test:contract; npm run build.
- Configure the variables in .env.example, and verify the Supabase migrations/RPCs
  are applied to the intended test database. Never expose the service role key.
- Verify sign-up/sign-in, confirmation callback, owner A vs B isolation.
- Verify source saved before AI call; failed extraction preserves source; stale analysis
  cannot overwrite a later scope revision; retry using saved source.
- Verify questionnaire loading, choice/text/conditional text, validation, one-time receipt,
  revoked link, already submitted link, rate limiting, and ambiguous write reconciliation.
- Verify review, stale response rejection, brief export and existing dashboard flows.
- The branch has not been built or exercised by the integration environment.
