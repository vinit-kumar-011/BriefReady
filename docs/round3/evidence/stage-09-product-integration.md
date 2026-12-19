# Stage 9 — Repository integrity and product integration

## Scope and provenance

Audit performed on `arena/f32e8f5e-briefready`. Checkout began at `9a63ae52a3347dab87daacf5c28de34052d339c0` (the stated main/base commit), with accumulated Round 3 changes already present in staged/unstaged/untracked working-tree state. No existing work was reset or discarded. The six reported abbreviated historical commits (`a8b9c75`, `755db3e`, `9425027`, `853345a`, `256ae57`, `5d79a6f`) are not present in the local Git object database, so ancestry and source-tree equivalence cannot be established from this shallow checkout. Their absence does not demonstrate missing implementation; product source and recorded stage evidence were inspected directly.

Specs reviewed: master specification, shared contract, persistence, team execution and acceptance gates; Stage 1A/1B/1S and Stage 2–8 evidence files are present. Historical evidence is treated as historical, not as current verification.

## Integration review and correction

Reviewed project shell and tab routing, shared project mutation lifecycle, source import/compile handoff, adaptive questionnaire preparation and review, brief editing/export, baseline creation/comparison, protocol inventory, migration and SQL harness. The shared shell keeps the existing project navigation and theme; source import remains explicit, reviewed and separate from compilation; questionnaire publication and response acceptance remain deliberate user actions; baseline capture is distinct from scope/document revisions.

Found a concrete falsey-revision edge case in `ConversationImport.save`: `!draftRevision.current` rejected a valid extraction at initial scope revision `0`. Changed the guard to a null check. This preserves server authority and allows a valid revision-zero draft to proceed to the existing expected-revision check; no fabricated state or automatic retry is introduced.

No other speculative refactors were made. Existing integrated unit/service/route tests cover conversation extraction/import, clarification planning/publication, response lifecycle, baseline operations/diffs and project-state safety; the full suite remains intact (164 tests). The repository has no browser automation dependency, and no browser session was run. No accessibility audit, live PostgreSQL migration/RPC/RLS run, Gemini/provider test, authenticated end-to-end run, or screenshot acceptance was performed. These remain release verification gates, not passed claims.

## Verification executed

- `npm ci`: passed, lockfile install; npm reported 0 vulnerabilities (peer dependency warnings for ESLint 10 vs ecosystem plugins).
- `npm run typecheck`: passed.
- `npm run check:contract`: passed.
- `npm run test:contract`: passed, 23 files / 164 tests.
- `node scripts/check-offline.cjs`: passed static/syntax invariant checks (18 TS transpile syntax checks, 34 executable invariants, 6 SQL schema/RLS text checks, 17 route registry checks, 10 RPC parameter checks); explicitly does not execute PostgreSQL or Zod runtime.
- `npm run lint`: passed.
- `npm run build`: passed on the final Stage 9 source tree; Next.js production compilation, TypeScript, static generation and route build completed.

Protocol inventory: 17 registered operations; 0 planned operations; all routes are registered as implemented. The only added schema objects observed in the Round 3 migration are the `scope_baselines` table and its associated indexes/policies/functions; the historical Round 2 migration was not edited. No additional feature or operation was introduced during Stage 9.

## Stage 10 handoff

See `stage-10-verification-matrix.md`. Stage 9 is implementation-integrated and locally validated, not live-release verified. Proceed to Stage 10 verification only; no production readiness claim is made.
