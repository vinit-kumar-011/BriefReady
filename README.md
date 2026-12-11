# BriefReady — Kickoff baseline 4.1.2
**Byte Benders | Round 2 | 10 December 2026 | Development baseline, live integration pending**

This package replaces the v4.1 and v4.1.1 implementation handoffs and the earlier backend blueprint. Product scope remains frozen. Archive the old PDFs and ZIP; do not use them to infer API names, SQL, fields, option IDs or behavior. This is not a complete deployable Next.js app.

## Read and install
1. Everyone reads `docs/00-shared-contract.md` and `docs/03-release-gates.md`.
2. Frontend (Sneha + Vinit): `docs/01-frontend.md`, `src/lib/contracts/schemas.ts`, `protocol.ts`, `src/lib/api-client/index.ts`, `tests/bloom-salon.json`.
3. Backend/core (Aayushman + Prateek + Vinit): `docs/02-backend-core.md`, `supabase/migrations/202612100001_contract.sql`, shared schemas, templates, reference compiler and invariants. Research/QA: `docs/03-release-gates.md` and fixtures.
4. One Git repository and one Next.js App Router project (`src/`, TypeScript, Tailwind, `@/*` alias). Copy the package's `src/lib`, `docs`, `tests`, `scripts`, migration, `.env.example`, and `tsconfig.contract.json`. Review existing conflicts in a shared PR; do not replace a working app. Merge `package.contract.json` scripts and dependencies into the actual package.json, then install dependencies including Supabase SSR/JS and Gemini SDK. Commit one lockfile. Never commit keys.
5. Run `npm run check:contract`, `npm run test:contract`, `npm run build`. `node scripts/check-offline.cjs` is a supplemental syntax/static/reference logic check, not a substitute. `node scripts/generate-fixture.cjs` regenerates the synthetic fixture using the reference rules (after TypeScript is installed).
6. Apply only the included migration to a fresh disposable Supabase project. Do not apply over the earlier 11-table schema or 4.1.1 schema; no upgrade migration or production data conversion is supplied. Generate database types using `npx supabase gen types typescript --project-id <project-id> > src/types/database.ts` (create directory first). Confirm all tests in release gates before using shared deployment.

## Authority and change control
Machine-readable schemas and protocol define the HTTP boundary; SQL defines persistence and RPC signatures; template registry/reference compiler and invariants define the reference domain behavior; Markdown defines orchestration and UI behavior; PDF is a team guide. Any disagreement is a blocker requiring one reviewed PR changing all affected files, tests and fixture together. Vinit approves a single commit and shares its hash. No independent contract variants. Frontend must not import server reference logic or database types, call Supabase application tables, or guess options or verdicts. Direct Supabase Auth only is permitted. This is a code-backed specification, not a guarantee of a completed application.

## Status
See `VERIFICATION.md` and `docs/04-audit-disposition.md`. Actual Next.js handlers, Auth wiring, database adapters, AI calls, manual command service, UI and live tests remain team deliverables. The reference compiler is executable, but semantic requirement accuracy remains a human responsibility. Do not present synthetic fixture output as live AI.
