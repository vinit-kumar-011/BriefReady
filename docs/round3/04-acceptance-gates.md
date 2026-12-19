# Round 3 acceptance and regression gates
Status: test plan; no new tests have been executed. Existing historical evidence is not current release proof.
Baseline SHA 9a63ae52a3347dab87daacf5c28de34052d339c0. Preserve all existing Vitest tests and docs/03-release-gates.md scenarios (T01–T24/CT01–CT18). Test on disposable accounts/database; no production writes or real client chat content.

## Phase 0 commands (actual checkout, pinned lockfile)
npm ci
npm run typecheck
npm run check:contract
npm run test:contract
node scripts/check-offline.cjs
npm run lint
npm run build
Run existing smoke-backend.mjs and backend-gates.mjs per their usage on disposable configured env with two test identities. Never paste secrets into issue/PR/evidence. Test current UI on local browser. Record SHA, environment (local/preview), commands, pass/fail/skip counts, safe error messages and fixture IDs. Do not convert pending to passed. If historical app already fails, document and fix before dependent work. No full baseline checkout/run performed by docs author.

## Contract/testing groups
Pure tests: schemas (strict/unknown keys, old 10 + new 7 operations), image validators/AI mock output, append-only import, reason code/priority, scope-diff stable membership/flags/order, snapshot invariant/summary. Integration: actual Postgres migration permissions and RPCs on fresh/populated disposable DB; Test two user accounts, owner/public boundaries. Live provider tests: one small redacted synthetic screenshot and one real Gemini text analysis; verify actual model config, avoid testing secret/raw-provider logging. Browser: complete review, client phone/incognito, persistence, export.

## CI gates
| ID | Scenario / expected |
| --- | --- |
| G-CI01 | Missing auth and foreign job (401/404), no provider call. |
| G-CI02 | Non-image, fake MIME, malformed base64, invalid header/dimensions, oversized binary/JSON rejected before provider. Existing non-extract 64 KiB bound unchanged. |
| G-CI03 | Consent missing/false or missing origin/contract rejected; prompt-injection text in image never executes instructions. |
| G-CI04 | Valid JPEG/PNG real configured provider returns ordered schema-valid draft and uncertain speaker info, no mutation/auto-confirm. |
| G-CI05 | Invalid output, timeout, provider error, quota and rate limit show safe error; no source/revision write, manual paste remains usable. |
| G-CI06 | Owner adjusts segments/speakers, removes one, chooses import; only reviewed visible segments persist in order; IDs/timestamps server-owned. |
| G-CI07 | Blank/over-limit/invalid speaker/no attestation rejected; no partial append. Unknown/freelancer-only evidence cannot confirm client commitment. |
| G-CI08 | Import concurrent with scope update / duplicate old-revision import: exactly one valid writer, other conflicts; no duplicate or erased existing source; stale link stays stale. |
| G-CI09 | Reload shows saved imported sources, analyze selected client source, exact evidence offsets and human review; AI failure retains saved sources. |
| G-CI10 | Image not stored in DB/events/logs/public payload; mobile keyboard, cancellation and manual entry fallback work. |

## AC gates
| ID | Scenario / expected |
| --- | --- |
| G-AC01 | Plan shows canonical prioritized <=3 questions; freelancer-only, inactive, resolved excluded. Stable ordering across refresh. |
| G-AC02 | Review Preview before accept shows projected changes without writing; unknown/other do not resolve automatically. |
| G-AC03 | Accept online booking payment -> amount/refund/failure/provider activate where applicable, actual reasons; provider stays internal; independent explicit online payment handled correctly. |
| G-AC04 | Offline payment without independently confirmed payment deactivates payment checks; stale obsolete decisions clear; unaffected preserved. |
| G-AC05 | Ordered round history includes prior revoked and accepted/dismissed responses; no invented historical activation after reload. |
| G-AC06 | Guided publishNext requires terminal reviewed response, explicit confirm and matching current revision; prior submitted or absent fails; unknown/other handled by existing review. |
| G-AC07 | Successful atomic replace: new one-time link, prior revoked, unchanged scope/doc rev, exactly one non-revoked link; public old link unavailable, new form <=3 canonical questions. |
| G-AC08 | Concurrent next/next and next/revoke; exactly one new publication when valid, no double link, no lost prior records; multi-statement failure rolls back old link. |
| G-AC09 | Old/stale response cannot overwrite scope, wrong owner/foreign ID denied; duplicate public submit still one response. |
| G-AC10 | Two successive live rounds on second device/incognito with accepted answers; newly activated test displayed, history persists and safe failure recovery for lost URL. |

## SV gates
| ID | Scenario / expected |
| --- | --- |
| G-SV01 | Baseline create requires owned job and valid revisions plus reviewed included feature/deliverable; empty/unreviewed-only job denied. |
| G-SV02 | Failed/warning/pending scope requires true acknowledgeUnresolved; label working baseline; no claim client sign-off. |
| G-SV03 | Capture copies exact locked state/title/presentation and compiler result; stored snapshot immutable; reload shows summary; no scope/doc change or stale questionnaire merely from capture. |
| G-SV04 | Stale scope OR doc revision, too many snapshots/oversized snapshot, duplicate revision denied; concurrent creates serialize version uniqueness. |
| G-SV05 | New included requirement detected by stable ID, pending suggestion separate; potentialScopeExpansion true only for included addition. |
| G-SV06 | Existing included requirement modified on material field; exclusion/removal detected; candidate becoming included counts added; no double-count. |
| G-SV07 | Reordered arrays/whitespace/title of project/doc order only -> zero material changes, evidence change tracked separately; preserve exact original snapshot. |
| G-SV08 | Activations/deactivations, reopened/resolved, decision value and dependency changes flagged; no internal raw signature returned; no cost/schedule prediction. |
| G-SV09 | Deterministic stable ordering/multiflag rows, no AI calls on compare or save, read-only comparison returns correct current revisions. |
| G-SV10 | Foreign baseline/job IDs return 404, anon/authenticated direct REST/RPC denied, no snapshots or owner metadata in public questionnaire response. |
| G-SV11 | New baseline later than previous selectable; earlier stored snapshot unchanged; unknown snapshot version fails safely without repair; rollback app doesn't delete snapshots. |
| G-SV12 | Live screenshot/clarify/baseline/new client addition/recompile/diff/export flow; comparison shows exact affected tests and preserved unresolved scope. |

## Final release gate (all mandatory)
- Full Round 2 regression: all previous tests and both existing gate scripts pass on fresh integrated preview; no skipped critical gates. New schema/runtime tests and database migration gates pass. Record actual counts/commit, not aspirational.
- One complete two-device browser workflow using real API, auth, database and Gemini; test light/dark, 360/768/1440px, keyboard focus, old link, error/retry, refresh, login/logout and exports. Profile only measured results; no claim WCAG compliance without assessment.
- No public secret leak, no raw token/image/source logs; no unauthorized feature promises. Report actual limitations and exact deployed SHA. Update README's stale build status and explain R3-specific boundaries. Keep Round 2 main available until approval.
- Demo checklist: capture screenshot → verify speakers → compile → review evidence → round 1 → accept and see dependent questions → round 2 → review → baseline → changed request → review new included feature → deterministic diff → brief export.
- Release stop conditions: regression in auth/ownership/duplication/stale/atomic writes, false confirmation, incorrect diff, fake live responses, screenshot privacy exposure or failing critical build. Fix before promoting.
