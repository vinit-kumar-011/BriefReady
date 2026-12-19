# Stage 10E.2 — Database verification

**Date:** 2026-12-18 (UTC)  
**Branch:** `arena/f32e8f5e-briefready`  
**Scope:** Read-only inspection of the connected Supabase candidate and local quality gates. No database, deployment, or application data was changed.

## Executive result

**Overall: CONDITIONAL PASS for local code-quality checks; FAIL / NOT TESTED for live Round 3 database readiness.** The connected Supabase project is healthy, but its identity as the intended BriefReady environment and its production/staging classification are unconfirmed. Its observed catalog lacks Round 3 baseline artifacts. The migration ledger was unavailable, so migration application status cannot be asserted. No migration was run, and no runtime API or authenticated-user validation was attempted.

## Target and evidence

The Supabase connector identified project `briefready-v412` (`zbmgdcorhnosmovyrwxs`), region `ap-south-1`, status `ACTIVE_HEALTHY`. This does **not** establish that it is the intended target or whether it is production. A read-only metadata check confirmed database `postgres`, role `postgres`, `public.jobs` existence, and that the connector session's read-only setting was `off`; the queries issued were metadata-only. An existence check confirmed at least one jobs row, but no row contents were selected.

The inspected catalog showed `jobs`, `questionnaires`, `responses`, `events`, and `rate_limits`, all with RLS enabled. `public.scope_baselines` was absent. The inspected Round 2 RPCs (`br_event`, `br_create_job`, `br_apply_scope`, `br_edit_presentation`, `br_publish`, `br_revoke`, `br_submit`, `br_review`, `br_rate_limit`) existed. The Round 3 functions `br_create_baseline(uuid,uuid,integer,integer,text,jsonb)` and `br_publish_next(uuid,uuid,integer,uuid,text,jsonb)` were absent. Inspected existing RPCs were SECURITY INVOKER with empty search path; service-role execute was present and anon/authenticated execute was absent. RLS was enabled on the inspected tables; no policies were returned by the policy query. The service role had SELECT on the inspected Round 2 tables; anon and authenticated did not have jobs SELECT.

The connector's `list_migrations` returned no entries, and the attempted migration-ledger relation was not visible. These results mean migration history is **unknown**, not that no migrations ran. No private data or credentials are included here.

## Migration status

| Migration | Status | Evidence / limitation |
|---|---|---|
| `202612100001_contract.sql` | **NOT TESTED — application state unknown** | Migration listing was empty and no usable ledger was visible. Catalog inspection did not establish whether this migration ran. |
| `202612180001_round3.sql` | **FAIL — required artifacts absent in inspected candidate; application history unknown** | `scope_baselines` and `br_create_baseline` were absent; `br_publish_next` was absent. This does not establish the intended target identity or migration history. |
| `202612180002_adaptive_acceptance_provenance.sql` | **NOT TESTED — application state unknown** | No migration ledger was available and the target identity is unconfirmed; no conclusion about application can be drawn from this inspection. |

**Decision:** Do not apply, rerun, or repair migrations against this project until an authorized owner confirms exact project/environment identity and an explicitly reviewed migration plan. Preserve existing data; no reset or destructive action is appropriate.

## Baseline 500 and lifecycle validation

The prior Stage 10E.0 audit records `GET /api/jobs/[id]/baselines` returning HTTP 500 as reported but unreproduced. The candidate schema's missing `scope_baselines` is a plausible compatibility problem for the baseline endpoint, but because the database target is not confirmed and no request was executed, it is **not established as the actual cause**. Baseline list/create/compare were **NOT TESTED** against a test user. Accepted-response adaptive lifecycle, owner isolation, stale-write rejection, and data preservation were **NOT TESTED** at runtime. No fake auth, provider call, or test data was introduced.

No Vercel project matching “briefready” was found; the available `vinit-portfolio` project is unrelated. No deployment was attempted.

## Quality gates

Dependencies were installed with `npm ci` (455 packages; audit reported zero vulnerabilities; npm emitted peer-dependency warnings for ESLint 10 versus plugin peer ranges). All seven requested local gates completed successfully:

| Gate | Result |
|---|---|
| `npm run lint` | **PASS** |
| `npm run typecheck` | **PASS** |
| `npm run check:contract` | **PASS** |
| `npm run test:contract` | **PASS** — 27 files, 195 tests |
| `node scripts/check-offline.cjs` | **PASS** — 18 TypeScript syntax checks, 34 executable invariants, 6 SQL table/column/RLS checks, 17 endpoint registry/document checks, 10 RPC parameter checks. PostgreSQL and Zod runtime were not executed. |
| `npm run build` | **PASS** — Next.js production build completed, including type checking and route generation |
| `git diff --check` | **PASS** |

These are local checks only; they do not prove live database or API behavior.

## Required follow-up before final release

1. Confirm the exact Supabase project reference and whether it is staging or production with the authorized project owner.
2. Compare the three migration files and their expected schema/RPC/grant/RLS details with the confirmed target; establish migration history from an authoritative ledger or approved metadata procedure.
3. If authorized, prepare and review an exact migration plan. Prefer isolated staging. Do not run migrations against an uncertain or production target without explicit approval.
4. Once the schema is safely available, reproduce and diagnose the baseline 500, then validate baseline list/create/compare and adaptive acceptance lifecycle using an authorized test identity, including ownership, stale rejection, and preservation assertions.
5. Record actual runtime evidence before marking those items passed. No deployment or Stage 10E.3 work is included in this report.
