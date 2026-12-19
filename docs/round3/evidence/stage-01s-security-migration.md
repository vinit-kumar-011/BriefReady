# Stage 1S — Targeted dependency security migration

## Result

**PASS for dependency remediation and engineering checks; production release gates remain separate.** This work preserves external API contracts and Round 2 compiler behavior. No Round 3 operations, database changes, production data writes, or deployment were made.

## Start state and baseline

- Branch: `arena/f32e8f5e-briefready`; start HEAD: `72a45d1`.
- Working tree was clean before this work; prior font, React/lint and Stage 1A evidence commits were preserved.
- Runtime/tooling: Node `v22.22.3`, npm `10.9.8`.
- Initial direct dependencies: Zod `3.25.76`; Vitest `3.2.7`; ESLint `^10`.
- `package.contract.json` also declared Zod `3.25.76` and Vitest `3.2.4`; it was updated to keep the alternative contract manifest aligned.
- Existing Vitest config was `vitest.config.ts`, alias `@` to `src`, 10s test timeout.
- Baseline: lint clean, typecheck and contract typecheck clean, 60 tests / 6 files pass, offline architecture checker passes.
- `npm audit --json` before migration: 4 groups (1 moderate, 1 high, 2 critical); production-only audit: 1 high group (Zod).

## Advisory verification and changes

### Zod (P0)

- npm audit identified GHSA-mrhx-c7xc-m3w5 (npm source 1243066), range `<4.6.6`, for oversized constrained collection validation leading to memory exhaustion.
- Confirmed registry version Zod `4.6.7` exists; audit fix metadata identified `4.6.7` as the patched candidate. No fixed Zod 3 version was available in registry/audit metadata.
- Migrated both package manifests and lockfile from Zod `3.25.76` to exact `4.6.7`. The migration changes no schema or application implementation files; existing Zod 3 public APIs used here compile on Zod 4. No `zod/v3` imports or compatibility shim were introduced.
- Full source inspection found Zod use in shared schemas/types, hooks, DTO and backend request/result parsing, questionnaire/review validation, API response validation, compiler generic types, error issue paths, and Gemini extraction. Schema features include strict objects, discriminated unions, records, enums, UUID/date-time validators, refinements, optional/nullable values, issue arrays, inferred types, and Gemini `Extraction.safeParse`. No private Zod runtime internals are used.
- Added `tests/zod-compat.test.ts` (8 tests) against actual schemas and existing synthetic `bloom-salon.json`: strict unknown-key rejection; required/optional/nullable fields; UUID validity; enum/revision constraints and issue paths; numeric, text, and collection boundaries; duplicate answer IDs; evidence offsets; request/result registry and success/failure envelopes; stored `JobState`/`JobDTO`; public questionnaire; Gemini extraction output. The compatibility suite passed under Zod 3 before upgrade (68 total suite tests) and under Zod 4 afterward (68 total).
- Zod migration required no schema/API/error formatter adjustment. Contract version remains 4.1.2; no routes, envelopes, status codes, state/template versions, canonical templates, requirement/test identities, compiler business rules, ownership behavior, or DB schema changed.
- After migration, `npm audit --omit=dev --json` reported zero findings. No production Zod advisory remains in registry audit results.
- Actual Gemini provider round-trip was not run: no authorized `GEMINI_API_KEY`/model environment or disposable provider test configuration was available. The extraction schema validates representative provider-shaped output locally. Keep live provider verification as a release gate.

### Vitest / transitive test stack (P1)

- Fresh initial audit advisories: Vitest GHSA-82fw-gwwq-j7x9 (npm source 1193683; Vitest range `0.0.95–4.1.10`, affected mock redirect path; linked `@vitest/mocker` range `>=2.1.0 <4.1.11`); `@vitest/mocker` GHSA-82fw-gwwq-j7x9 and GHSA-qxg6-89mg-rqv8 (npm source 1242767; manual mock code injection, range `>=2.1.0-beta.7 <4.1.12`); `tinypool` GHSA-5gmw-xhrv-c9v3 (source 1241260, `<=2.1.0`) and GHSA-85c8-ppgw-ccpr (source 1241261, `<2.1.2`). Mechanisms reported are mock redirect/path traversal and worker-option prototype-pollution/RCE.
- Registry metadata verified Vitest `4.1.12`, Node range `^20 || ^22 || >=24`; active Node 22.22.3 is compatible. Version is patched beyond the audit's affected ranges. Vitest 4 adds compatible Vite peer/dependency requirements; resolved installed Vite is `8.4.4` (Node range includes >=22.12).
- Upgraded from Vitest 3.2.7 to exact 4.1.12. The install was made with `--legacy-peer-deps` after npm 10.9.8's ideal-tree resolver crashed (`Cannot read properties of null (reading 'edgesOut')`) when resolving Vitest's optional browser peers. Lockfile is subsequently reproducible with ordinary `npm ci` (no flag needed).
- Renamed config to `vitest.config.mts` to keep the ESM config warning-free with Vite 8. Existing config behavior (alias, test timeout) is unchanged. `vi.mock`, `vi.hoisted`, `vi.fn`, assertions, CLI invocation and all tests run unchanged; total suite count rose from 60 to 68 due compatibility tests.
- Actual BriefReady usage of Vitest is local/CI test execution, including code-authored mocks. No Vitest UI/browser server is configured or run; tests are not exposed to untrusted networks. The patched tree no longer includes `tinypool` in Vitest's dependency chain. Fresh full audit reports zero findings, so the recorded development advisories are resolved. Do not expose test/dev servers to untrusted networks regardless.

### ESLint peer warnings (P2)

- `eslint-config-next@16.5.1` declares ESLint `>=9`, but bundled `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`, and `eslint-plugin-react@7.37.5` peer ranges end at ESLint 9. ESLint `10.17.0` runs the flat config and `npm run lint` produces zero diagnostics, while `npm ci` still emits npm ERESOLVE override warnings for these nested peer declarations.
- A trial ESLint `9.39.5` satisfied those ranges and lint/tests passed, but npm marks that release unsupported/deprecated. It was not retained solely to quiet warnings; package uses maintained ESLint `^10.17.0`. No lint rules were weakened. P2 remains a documented tooling peer mismatch; resolve when Next's bundled plugins declare ESLint 10 support or a maintained supported alternative is validated.

## Verification results

Final run after dependency changes:

- `npm ci`: passed; installed 455 packages; npm reports 0 vulnerabilities. Emits the documented ESLint peer override warnings and `node-domexception` deprecation warning.
- `npm run lint`: passed, zero errors/warnings.
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: 7 files, 68 tests passed (original 60 plus 8 Zod compatibility tests).
- `node scripts/check-offline.cjs`: passed: 8 TypeScript syntax transpiles, 34 invariants, 5 SQL/RLS, 10 route/document, 8 RPC parameter checks. Its own output explicitly notes Zod runtime/PostgreSQL not executed; Zod runtime behavior is additionally exercised by Vitest suite.
- `npm run build`: passed with local system font stacks; no Google Fonts fetch.
- `npm audit --json`: exit 0, 0 total vulnerabilities.
- `npm audit --omit=dev --json`: exit 0, 0 total vulnerabilities.
- `git diff --check`: passed.

## Changes/commits

- `df9a422` — `test(security): capture existing Zod contract behavior` (test baseline added before migration).
- `6ac62c6` — `fix(security): migrate Zod to a verified patched release`.
- `1a33380` — `fix(security): remediate Vitest dependency advisories`.
- `5feba96` — `test(security): cover Zod bounds and validation paths`.
- This report is committed separately.

## Remaining release gates

- No real Gemini provider call or authenticated backend smoke test was run; credentials/disposable provider environment were unavailable.
- No browser visual or authenticated workflow acceptance was run; system-font substitutions from prior baseline work require visual review.
- PostgreSQL/offline checker does not execute a database; no database was accessed or modified.
- ESLint peer-range warnings remain during `npm ci`, despite runtime lint passing cleanly.
- No production security findings remain in the final npm audit results. Production release still requires owner-run acceptance for the live-provider/authenticated/browser checks; this report does not authorize deployment.
