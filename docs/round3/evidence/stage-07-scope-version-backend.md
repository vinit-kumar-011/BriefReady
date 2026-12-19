# Stage 7 — Scope Version Intelligence backend

## Status and provenance

Implementation is on `arena/f32e8f5e-briefready`, based on `853345a53210457595b2870abe69b732d7ab6a7f` (the confirmed working HEAD at Stage 7B start). The existing untracked baseline service and three route files were preserved and completed; no migration, dependency, frontend or production-data changes were made.

## Implementation

The baseline services use the existing owner-filtered repository adapters, coherent owned snapshot loader, canonical `compileState`, SnapshotV1 schema, and atomic `br_create_baseline` adapter. Listing returns only summary rows. Creation checks both request revisions, requires a qualifying requirement under the canonical `included()` predicate and explicit acknowledgement for unresolved compiler verdict/pending candidates, then constructs SnapshotV1 server-side and invokes the one-shot RPC. The adapter validates persisted state and canonical compile and fetches the authoritative stored summary. Comparison validates the owner/job-scoped historical snapshot and expected current revisions, then calls a pure comparison module and does not write.

`baseline-diff.ts` compares UUIDs and test IDs with stable sorting. Requirement membership uses `included()`: additions, removals and modifications are separate; current pending (neither included nor excluded) requirements are separate; material fields follow Stage 6B trim/set semantics; evidence tuple comparison is exact `(sourceId,start,end,quote)`, order-independent, and only reported for same-ID included requirements. Test flags cover activation/deactivation, resolution/reopen, decision value, blocking, owner, dependency signature and trimmed question changes. The public DTO contains only the redacted flag, never the signature. Presentation is independent, and expansion is true only for an included addition. Results are validated by `BaselineComparison`.

Three authenticated App Router handlers use the shared contract route wrapper (strict request/result schemas, contract header, same-origin mutation guard, bounded bodies, standard errors and no-store). Baseline operations are now registered as implemented; the inventory remains 17 operations at contract 4.1.2 with zero planned operations. The offline checker now checks that every registered operation maps to a handler.

## Verification recorded

- Final full regression run: 22 test files / 159 tests passed, including all pre-existing 149 tests and 10 focused Stage 7 pure comparison, route-wrapper and actual Stage 6B command demonstration tests.
- Integrated supported command-path scenario (based on the accepted Bloom Salon fixture) produced same-ID requirement `00000000-0000-4000-8000-000000000003` modified, `00000000-0000-4000-8000-000000000004` removed, and newly reviewed requirement `b674094f-8ccc-41f2-be26-60441dcc83fe` added; pending candidate `Gift card support` remained separate. Provenance changed for requirement `...0003`.
- The actual `booking.payment` test reported `reopened`, `decision_changed`, and `dependency_changed`; new/removed deliverable tests and affected booking/payment dependencies were also surfaced. The fixture's accepted booking decision was therefore not falsely claimed to be preserved under a changed signature. The original baseline state remained byte-for-byte equal to its captured copy.
- Final lint, typecheck, contract typecheck, offline architecture checks and production build passed. `npm audit --json` and `npm audit --omit=dev --json` each reported zero vulnerabilities.
- `git diff --check` and `git diff --cached --check` passed before commit; repeat at final staging.
- No PostgreSQL instance was used. The atomic SQL behavior, concurrent version assignment, constraints, and RLS remain live disposable-database release gates. No browser or provider verification was performed.
- No PostgreSQL instance was used. The atomic SQL behavior, concurrent version assignment, constraints, and RLS remain live disposable-database release gates. No browser or provider verification was performed.

## Security and Stage 8 handoff

All handlers authenticate via the shared owner route wrapper. Repository reads constrain job ownership and baseline job identity; missing/foreign resources share NOT_FOUND. Requests supply IDs/revisions/label/acknowledgement only, never snapshots or compiler output. Historical sources and dependency signatures are not returned. The current typed transport is `request()` from `src/lib/api-client/index.ts` (there are no operation-specific convenience methods yet). Stage 8 calls are `request('listBaselines', { id: jobId }, undefined)`, `request('createBaseline', { id: jobId }, { expectedScopeRevision, expectedDocRevision, label, acknowledgeUnresolved })`, and `request('compareBaseline', { id: jobId }, { baselineId, expectedScopeRevision, expectedDocRevision })`. Eligibility is reviewed confirmed included feature/deliverable; unresolved scope requires acknowledgement. Stale revisions should be handled by refreshing the job/baseline list and asking the user to retry; never automatically retry baseline creation after an ambiguous response.
