# Verification record — 4.1.2

Executed in local preparation environment (Node v22.16.0, global TypeScript):

- `node scripts/generate-fixture.cjs` generated all four synthetic states from the supplied reference compiler, not an independent hand-authored output.
- `node scripts/check-offline.cjs` passed. See verification-offline.txt for exact counts. It executes pure functions through TypeScript transpilation, tests evidence, state invariants, template flags, activation/reset, and three negative cases from prior audit. It also checks table/column/RLS declarations and endpoint/RPC naming by text inspection.
- The supplied Vitest suite validates all ten example envelopes and adds state/answer/evidence cases; it has NOT been executed here. Zod/Vitest and PostgreSQL were unavailable in the preparation environment. TypeScript syntax transpilation is NOT full typechecking; no live API, actual Supabase migration, transaction/concurrency, Gemini, Next.js build or UI test was executed.

Required before contract freeze / live integration: install pinned dependencies in app; `npm run check:contract`, `npm run test:contract`, migration on fresh disposable Supabase; generated DB types; real owner/direct-access and RPC transaction tests; all actual HTTP endpoints conform; full T01–T24 and CT01–CT18. Record commit hash and outputs in repo. Any failure is resolved in shared PR; do not claim 100% compatibility until evidence. This package is ready for independent work against one contract, not a finished application or security certification.
