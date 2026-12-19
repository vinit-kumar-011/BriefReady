# Stage 10E.0 — Deployment readiness checklist

**Audit only. No deployment performed.** Current branch source is Next.js App Router; `next.config.ts` contains no custom runtime/region/body settings and there is no `vercel.json`. `package.json` has `dev`, `build`, and `start` scripts. Local environment inspected: Node `v22.22.3`, npm `10.9.8`; the lockfile and current framework build are verified by the Stage 10E.0 gates. This is not evidence of a successful production deployment.

## Mandatory Vercel environment variables

Set these in the correct Vercel project and in each environment (Production, Preview, Development) intentionally. Never paste values into logs, PRs, or screenshots.

| Variable | Required | Scope / notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. Public configuration; must point to the intended project. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable/anon browser key. This is not a service credential. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Server-only secret**, bypasses RLS. Used by `src/lib/supabase/admin.ts`; must never use a `NEXT_PUBLIC_` prefix. |
| `APP_URL` | Yes | Canonical origin, e.g. `https://<chosen-production-host>` (origin only is preferred). Mutation Origin guard and `src/lib/backend/tokens.ts:shareUrl()` use this. Do not leave `.env.example`'s localhost value in production. |
| `RATE_LIMIT_SALT` | Yes | **Server-only secret**, used to salt hashed caller IPs/token rate-limit keys. Without it public reads/submits and AI limits fail closed. |
| `GEMINI_API_KEY` | Required for AI extraction | **Server-only secret**. Keep unset only if accepting that AI-based features return unavailable; never expose in client bundle. |
| `GEMINI_MODEL` | Required for AI extraction | Server-side model identifier passed to `@google/genai`. Must be verified in the chosen Google project/account for multimodal input, JSON response schema support, availability and quota. README's example `gemini-3.5-flash-lite` is a configuration example, not live compatibility evidence. |

`.env.example` contains blank key placeholders (and a local localhost APP_URL). It is expected to be committed; it is not a production configuration. `git ls-files` found `.env.example` but no committed `.env*` secret file or PEM. Do not output actual local/Vercel values when checking configuration.

## Required configuration steps

1. **Choose the canonical public production origin first.** Set `APP_URL` in Vercel Production to that exact HTTPS origin. `shareUrl()` uses this trusted value, never the incoming Host header. This is essential for public questionnaire links: an incorrect value can create localhost or wrong-host links.
2. In Supabase Auth URL Configuration, set Site URL to the selected production origin and allow the exact `/auth/callback` redirect (and any approved Preview origins that will be tested). Auth signup currently requests `window.location.origin + '/auth/callback'`; callback redirects are normalized to `APP_URL` in `src/app/auth/callback/route.ts`. Confirm email-confirmation behavior and URL allowlists for the actual auth settings.
3. Confirm the matching Supabase project has the expected contract schema and both migrations (`202612100001_contract.sql` then `202612180001_round3.sql`) applied. Use the read-only diagnostic in `supabase-readonly-diagnostics.sql`; do not repair production by running migrations during this audit.
4. Confirm the `service_role` key is only a server environment variable. The app's admin client is marked `server-only`; route handlers use verified Supabase Auth and owner filters before service-role reads/writes.
5. Set Gemini key/model only after confirming provider access and quota. Test with an authorized disposable project and non-sensitive synthetic input; no live Gemini call was made as part of this audit.
6. Configure all mandatory variables on Preview separately. Do not accidentally point Preview at production data. Use only approved disposable/test infrastructure for mutation acceptance.
7. Deploy only after local `npm run build` and an authorized non-production smoke plan pass; then verify login/logout, source save, public questionnaire open from a separate unauthenticated browser, response review, baseline history, and exported content. This audit itself does not authorize deployment.

## Runtime and request limits

- `next.config.ts` does not opt routes into Edge runtime. Route handlers use Node APIs (`node:crypto`, `Buffer`) and `@google/genai`; deploy them in a compatible Node runtime, not Edge.
- Extract route caps JSON at 2,900,000 bytes (`src/app/api/jobs/[id]/conversation/extract/route.ts`). Encoded source image is limited to 2 MiB, 2,796,204 base64 characters, max 4096 per edge and 12 million pixels. The server reads a bounded stream before parsing and validates the decoded image header/dimensions before provider call.
- Ordinary route bodies use the contract's 65,536-byte cap. Hosting platform/request limits and serverless duration for the largest image/model call still require deployment smoke testing; no Vercel runtime was inspected.
- Gemini operations have a source-code timeout of 20 seconds, extraction retry cap 2 (SDK retry attempts set to 1); image transcript uses one model call. Host timeout/stream behavior is not established here.
- `npm run start` runs `next start`; Vercel normally builds/runs the Next adapter itself. No custom Vercel config was found/required by source, but platform build/runtime behavior is unverified.

## Release gates / unresolved deployment blockers

- The supplied observation of `GET /api/jobs/[id]/baselines` returning HTTP 500 is a P0 runtime blocker for the Scope Version demo until the read-only schema/privilege diagnosis and authorized test retest determine cause.
- Missing/incorrect `APP_URL` breaks mutation Origin checks and/or public links. Mandatory to verify before any publish test.
- Missing Supabase variables sends protected UI to `/login?auth=unavailable` and server admin routes fail. No deployment environment values were inspected.
- Missing or incompatible Gemini configuration leaves AI extraction unavailable. Provider/model behavior must be tested explicitly; never present test mocks as live provider acceptance.
- Supabase migration ledger/database permissions and Auth redirect allowlist are external dependencies; no external DB or Vercel environment was accessed.

**Disposition:** deployment is **CONDITIONAL GO only after** verified environment, schema/privilege diagnosis, and authorized non-production end-to-end smoke acceptance. No deployment was made.
