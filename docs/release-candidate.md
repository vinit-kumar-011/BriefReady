# BriefReady release candidate — contract 4.1.2

## Baselines
- Backend: `df436ee14b362fab8eb2a073490cddf10ebf43a6` (backend/platform; PR #7 merged).
- Frontend: `9645aa2759d61fdcd6cb3b39e097949c2fa0e825` (feat/topbar-workspace; includes login, public questionnaire, motion, dark mode and topbar).
- Common main: `d5ceff7fc177547ca629b10c6787e95b1921f808`.

The tested backend tree is the integration base; frontend changes are copied by exact blob SHA except overlapping auth paths. Both parents are retained in the integration commit. Browser/server Supabase helpers were byte-identical; keep backend versions. Reconcile callback (verified exchange, same-origin destination, dashboard default) and proxy (backend cookie refresh, redirects only on protected UI, API routes retain JSON authorization; public questionnaire excluded). Shared schemas, migrations, backend compiler, routes, tests, lockfile and database types are unchanged. No uncommitted local/stashed changes or unapplied premium installer included.

## Evidence and release gates
Backend evidence in docs/evidence-backend-gates.txt and docs/evidence-backend-smoke.txt is from the backend branch, not this integrated commit. PR #5 was open with no recorded review at integration. Do not merge or deploy until review and fresh checks.
1. npm ci; npm run typecheck; npm run check:contract; npm run test:contract; npm run lint; npm run build.
2. Copy .env.example to .env.local if missing; use the same configured test Supabase project, server-only service role and Gemini API key, GEMINI_MODEL=gemini-3.5-flash-lite (team-tested), APP_URL matching the actual app origin, and a strong RATE_LIMIT_SALT. Never commit credentials.
3. npm run dev; rerun scripts/smoke-backend.mjs and scripts/backend-gates.mjs per their usage comments using disposable accounts and test database only.
4. Two-device test: sign in, create project, paste real request, compile, inspect source evidence and blockers, publish clarification link, open on separate browser/device without auth, answer every question, submit once, refresh owner workspace, review/accept and verify revision and verdict, export brief. Verify invalid/revoked links, duplicate submission, stale responses, ownership, sign-out, theme persistence, mobile topbar, and keyboard focus.
5. Vercel preview: APP_URL must exactly match the preview origin (or use a stable deployment URL); configure Supabase redirect URL to /auth/callback on that origin. Test via two devices on that same deployed URL. Re-run gates and check logs without revealing secrets.
6. Review integrated diff, record new evidence and promote only after team approval.

No integrated build, browser, live database or deployment verification was performed by the GitHub connector.

## Final promotion update
- Backend follow-up: `ed3bdd33a6ffa475dfb8f2b099fe3da850ff705e`; includes live backend gate evidence (40/40), live smoke evidence, README additions and hardened auth callback. The callback keeps the backend's same-origin URL checks and provider error handling, with the integrated UI's dashboard default and login error message.
- PR #5 review recorded APPROVED from PrateekPanigrahi2008. User confirmed local dashboard, source persistence and compilation worked, and explicitly requested promotion without further UI changes.
- Live evidence applies to the backend deployment, not the combined frontend/backend release. Full integrated browser questionnaire, final build and deployed acceptance checks remain unverified by this integration session.
