# Stage 10A — Release candidate and infrastructure readiness

**Assessment: PARTIAL.** A reproducible local code checkpoint is established, but Stage 10B cannot start until an authorized disposable database and credentials are provisioned. This is not production readiness.

## Repository checkpoint and provenance

- Starting branch: `arena/f32e8f5e-briefready`.
- Starting HEAD: `8a34ef5d9f22ab83f82f4dec2c438bed632c01da` (`Integrate Round 3 product workflows and verification`), available locally and equal to the reported Stage 9 commit.
- Starting tree: clean; no extra staged/unstaged or untracked implementation was found.
- Checkout is shallow/grafted at base `9a63ae52a3347dab87daacf5c28de34052d339c0`. Earlier reported Stage 1–8 implementation commit objects remain unavailable; cannot infer exact ancestry or historical source equivalence. Stage 9 commit is the established local checkpoint.
- No production access, deployment, external project provisioning, or billable provider request occurred.

## Feature and handler inventory (source inspection, not live acceptance)

- Conversation Intelligence: browser image MIME/size/dimension validation; explicit consent before extraction; Gemini multimodal path with `GEMINI_MODEL` configuration; validated transcript draft; editable segments and speaker labels; explicit attestation; atomic append through existing scope RPC; explicit saved client-source selection/compile. Revision-zero import is covered by the production guard test below.
- Adaptive Clarification: canonical compiler-derived plan and ordering; round history; existing response review; explicit prepare/preview/confirm path; freshness checks; atomic replacement route; transient questionnaire URL state. No automated publication or acceptance.
- Scope Version Intelligence: immutable baseline RPC/migration; eligibility and unresolved acknowledgement; create/list services; stable-ID amendments; deterministic requirement/evidence/test comparison; Versions workspace and revision-bound freshness.
- Shared platform: existing Supabase session/auth and owner-scoped server services; typed API client and strict schemas; mutation/revision coordinator; existing RLS plus Round 3 policies; brief and exports; responsive tab navigation and theme tokens. Actual cross-account RLS and browser behavior are not established by inspection.
- Contract registry contains **17** operations and `PLANNED_OPERATIONS` is empty. The 13 App Router route files implement grouped routes, including all 17 operation paths. Static checker confirms registry/handler mapping; no handler is counted from its declaration alone.

## Revision-zero safeguard and regression tests

The save path uses production helper `canImportTranscriptDraft` from `src/lib/conversation-image.ts`. It requires explicit attestation, a non-null/non-missing integer draft revision including zero, matching active project identity, and equality with current project revision. `ConversationImport.save` passes its stored extraction project/revision and current project context before calling the existing mutation. The test reuses this exact helper and covers revision 0 success, null and undefined rejection, stale revision mismatch, different project ID, and absent attestation. Tests increased from 164 to **165**, without removing or weakening the previous suite.

## Reproducibility, dependencies, and security hygiene

- Runtime: Node `v22.22.3`; npm `10.9.8`.
- `npm ci`: passed from lockfile, installed 455 packages; npm reported 0 vulnerabilities. Repeat install emits `ERESOLVE overriding peer dependency` warnings because root `eslint@10.17.0` is newer than peer ranges accepted by Next's nested `eslint-plugin-import@2.32.0` (ESLint 2–9), `eslint-plugin-jsx-a11y@6.10.2` (3–9), and `eslint-plugin-react@7.37.5` (3–9.7). These are transitive plugins of `eslint-config-next@16.5.1`. `npm explain` confirmed the dependency paths. Lint runs successfully with zero output/errors. This is a declared ecosystem peer-range mismatch, not an observed lint failure; no dependency change was made.
- `package.json` currently uses several `latest` selectors for Supabase/Gemini packages, but the committed lockfile pins the installation graph for `npm ci`. Node/npm `engines` are not declared.
- `.env.example` contains the expected names with empty values; it is not a credential source. `.gitignore` excludes `.env*` except `.env.example`, dependency/build output, and common backups. Tracked-path and local environment-file inspection found no committed `.env`, key, dump, private screenshot, or transcript artifacts. No apparent secret-bearing file was found. This is a bounded repository hygiene scan, not a historical secret scan.

## Environment and infrastructure

Environment presence was checked by variable name only; none of the seven listed variables was set in the process environment. No values were printed.

| Variable | Stage/use | Availability |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser/server auth; app startup | Missing; declared in `.env.example` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser/server auth; app startup | Missing; declared |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side database client and owner-only API | Missing; declared; must be disposable-project credential only |
| `GEMINI_API_KEY` | Live image extraction / AI analysis | Missing; declared; no billable call made |
| `GEMINI_MODEL` | Provider model selection | Missing; declared; source requires this exact environment setting and has no inspected hard-coded model fallback |
| `APP_URL` | Same-origin/token URL handling and redirects | Missing in runtime; declared as localhost example |
| `RATE_LIMIT_SALT` | Server rate-limit key derivation | Missing; declared |
| `DATABASE_URL` | Not referenced by inspected app source or `.env.example` | Not currently required by application contract; disposable SQL connectivity should be supplied via approved Supabase local/remote test tooling, not an invented app variable |

| Capability | Availability / evidence | Blocker or status |
|---|---|---|
| PostgreSQL client/server | `psql` and `postgres` executables absent | No local engine/client |
| Supabase CLI | Project-local `supabase` CLI `3.6.0` available | CLI alone does not provide a running stack or authorized project |
| Docker / Podman | Both executables absent | Cannot launch Supabase local stack here |
| Authorized disposable database/project | None identified or configured | **Not available; do not connect to an unknown database** |
| SQL harness | `supabase/tests/round3_persistence.sql` exists | Cannot execute: no database engine/connection; static text checker is not SQL execution |
| Browser automation | No Playwright/Puppeteer package or browser scripts; no matching executables | No automation framework/session available |
| Browser executable | Chromium/Chrome/Firefox absent | Cannot perform real browser acceptance |
| Gemini | Integration code exists; API key and model are unset | Configuration not ready; provider not called |
| Supabase auth | Integration code and client/server modules exist; URL and publishable/service-role credentials unset | No authenticated identities or owner-isolation run |
| App startup | Next dev/start scripts and local packages exist; production build passes | Buildable, but configured application startup/auth is blocked by absent Supabase environment; no server was launched in this assessment |
| Smoke/gate scripts | `scripts/smoke-backend.mjs` and `scripts/backend-gates.mjs` exist | Require running app, `.env.local`, and two disposable test users; not run |

No authenticated identities, test database, browser sessions, Gemini request, SQL execution, or screenshots were fabricated.

## Final Stage 10A verification

| Command | Result |
|---|---|
| `npm ci` | PASS; clean lockfile install, 0 audit findings; peer warnings as documented |
| `npm run lint` | PASS; zero lint errors/warnings emitted |
| `npm run typecheck` | PASS after production guard integration |
| `npm run check:contract` | PASS |
| `npm run test:contract` | PASS; **23 files, 165 tests** (164 previous + 1 focused regression test) |
| `node scripts/check-offline.cjs` | PASS; syntax/static invariants and registry mapping; explicitly no PostgreSQL/Zod-runtime execution |
| `npm run build` | PASS; final code build is run after all Stage 10A code modifications |
| `npm audit --json` | PASS; 0 info/low/moderate/high/critical vulnerabilities |
| `npm audit --omit=dev --json` | PASS; 0 vulnerabilities |
| `git diff --check` / `git diff --cached --check` | PASS at final checkpoint |

Static SQL inspection is not PostgreSQL execution. No dynamic security, migration or browser acceptance is claimed.

## Stage 10B exact prerequisites

Stage 10B **cannot proceed immediately**. Obtain explicit authorization and provision a disposable Supabase project or local PostgreSQL/Supabase stack with: (1) empty database and a separately populated Round 2 fixture database; (2) test-only database credentials and project URL/anon-publishable/service-role keys; (3) two isolated test users for RLS/owner tests; (4) ability to create/drop/reset schemas, run migrations, invoke RPCs, inject transaction failure and run concurrent clients; (5) confirmed that no production project or data is attached. If using local Supabase, install/enable Docker or provide an approved database host and SQL client. Then execute both migrations and `supabase/tests/round3_persistence.sql` only against that disposable target, recording sanitized outputs and teardown/reset. Do not create paid infrastructure or apply migrations until explicitly authorized.
