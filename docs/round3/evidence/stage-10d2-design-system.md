# Stage 10D.2 — Design system, visual refinement and product positioning

**Status: CONDITIONAL PASS.** Frontend implementation and automated gates passed; meaningful visual/browser verification was unavailable. No backend, API route, database, shared-contract, auth-flow, compiler-algorithm, revision, baseline-persistence, or questionnaire-publishing changes were made. The known baseline-history HTTP 500 remains unresolved.

## 1. Starting branch, commit and repository state

- Branch: `arena/f32e8f5e-briefready`.
- Starting HEAD: `752d0c19e8f9921c2f93211f4dea9be5488026e8` — Stage 10D.1 report commit.
- Remote `origin` was configured to the repository and pointed at the same starting SHA when this stage began. The initial working tree was clean.
- Read the complete Stage 10D.1 audit, Round 3 acceptance gates, Stage 9 integration report and Stage 10A checkpoint. No repository `AGENTS.md` was present or modified.
- Verified the current baseline rather than relying only on historical numbers: 23 test files / 165 tests, 17 registered operations / 0 planned, contract version 4.1.2. The six required quality commands passed before implementation. `scripts/check-offline.cjs` reported static checks only, not PostgreSQL/Zod runtime.
- No production credentials were accessed, production database writes or Gemini requests were run, and no dependencies or environment variables were changed.

## 2. Files changed and reasons

### Semantic theme, controls and root behavior

- `src/styles/theme.css` — added explicit success, warning, error, informational, disabled, focus-ring and interactive-border theme roles in existing light/dark `[data-theme]` architecture; preserved existing background, surface, ink, brand, verdict, shadow and gradient variables. Semantic colors now come from foreground/surface/border token pairs rather than many one-off dark overrides.
- `src/app/globals.css` — changed shared visible-focus outline to the semantic focus token; added shared `.br-field` sizing/type/border/focus/disabled treatment for important application form controls.
- `src/app/layout.tsx` — added Next.js-supported `data-scroll-behavior="smooth"` on the document element because document-level smooth scrolling is explicitly enabled in CSS. Theme bootstrap, hydration suppression and reduced-motion CSS are unchanged.
- `src/components/ui/app-button.tsx` — made primary buttons solid plum rather than gradient, used semantic focus treatment and interactive secondary border, and added an optional shared destructive visual variant. Existing callers, button types, `disabled`, `loading` and mutation handlers remain intact.
- `src/components/auth/AuthPage.tsx`, `src/components/projects/{CreateProjectForm,ConversationImport,ScopeDialog,SourcesTab}.tsx`, `src/components/projects/brief/BriefTab.tsx`, `src/components/projects/questions/ShareQuestionnaireDialog.tsx`, `src/components/projects/versions/VersionsTab.tsx`, `src/components/questionnaire/QuestionnairePage.tsx` — aligned the most repeated field classes to the shared field role while preserving local margin, animation, background and validation behavior. Transcript segment actions now have min-44px touch height and shared focus treatment.
- `src/components/{marketing/HeroIllustration,dashboard/../}` plus the listed compiler/project/questions components — replaced palette-shade warning, error and success text/surface/border classes with semantic color utilities so explicit app theme selection is not coupled to Tailwind's OS-driven `dark:` variant.
- Existing `src/lib/theme.ts` persistence/OS fallback, `ThemeToggle`, App Router routes, topbar navigation and product stacked-card carousel were not replaced.

### Baseline error intelligence

- `src/lib/dashboard/baseline-errors.ts` — added pure presentation/reconciliation helpers. They inspect only typed existing `ApiError.code`, `status` and supported `retryAfterSeconds`; they never display an untrusted API error message. Unknown/malformed/server/network failures get operation-specific safe text.
- `src/components/projects/versions/VersionsTab.tsx` — separated list, compare and create failure handling. Added suitable sign-in/project-refresh/history-refresh paths and only shows a rate-limit duration when the API actually provides it. Existing history stays visible on a refresh failure with a stale note. Comparison failures no longer append a misleading mutation-style failure statement.
- Ambiguous create responses remain “outcome unknown”; there is no automatic write retry. A history read that fails produces a second warning that the creation remains uncertain and blocks explicit retry until a later successful history read confirms absence. If history includes the exact revisions, the saved record is selected with no retry.

### Product communication

- `src/components/marketing/Hero.tsx`, `Workflow.tsx`, `Features.tsx`, `Benefits.tsx`, `CtaBanner.tsx`, `src/app/(marketing)/page.tsx` — repositioned the landing page around a scope compiler for freelancers; matched the workflow to capture → review → compile → clarify → brief → compare; added the three actual innovations and a labelled, explicitly illustrative salon example; replaced overconfident “confirmation / get it right first time” language. Existing working `/login` and `#workflow` destinations are used by the hero CTAs.
- `Features.tsx` preserves the existing animated stacked-card preview; example content is only in static marketing content and never enters a project, ledger, dashboard or fixture.

### Regression test

- `tests/design-system.test.ts` — six focused checks for actual CSS token contrast pairs, safe operation-specific read errors, auth/not-found/revision recovery, rate-limit duration handling, safe mutation failure copy and safe history reconciliation.

## 3. F-01 resolution — semantic colors and source-computed contrast

F-01's explicit `text-amber-950`, `text-amber-900`, `text-rose-800` baseline dialog utilities were replaced by semantic warning/error tokens. The shared token pair is also used across compiler diagnostics, scope warnings, transcript errors, question/response states, creation forms and baseline list/compare surfaces. Status continues to have text/icon/copy, not color alone. Existing verdict token roles remain intact.

Contrast values below are **SOURCE-COMPUTED**, not browser-measured. The new regression test reads the authored color values from `src/styles/theme.css` and applies the WCAG relative-luminance formula; a successful test verifies the authored tokens, not computed browser cascade, opacity blending or every page combination.

| Pair | Prior finding from Stage 10D.1 | New source-computed ratio |
|---|---:|---:|
| Baseline warning foreground / light warning surface | — | 8.75:1 |
| Baseline warning foreground / dark warning surface | 1.20:1 amber-950 and 1.38:1 amber-900 | 8.84:1 |
| Error foreground / light error surface | — | 7.60:1 |
| Error foreground / dark error surface | 2.05:1 rose-800 | 7.08:1 |
| Success foreground / light surface | — | 7.29:1 |
| Success foreground / dark surface | — | 8.68:1 |
| Informational foreground / light surface | — | 9.52:1 |
| Informational foreground / dark surface | — | 9.63:1 |
| Visible focus / adjacent light surface | Existing outline used primary role | 7.50:1 |
| Visible focus / adjacent dark surface | Existing outline used primary role | 7.59:1 |
| Shared input border / light surface | Existing line border was very subtle | 4.17:1 |
| Shared input border / dark surface | Existing line border was very subtle | 3.94:1 |

The authored status text and focus/input boundaries meet the requested numerical targets in the tested pairs. This is not a universal WCAG conformance statement. Warning semantic borders are intentionally softer non-interactive boundaries and are not asserted to meet the 3:1 interactive-control threshold. No screenshot, browser contrast sample or broad component-level contrast matrix was produced.

## 4. Typography, components and spacing

- No font was added; Georgia/Times serif and Arial/system sans remain the existing display/body families.
- Marketing headings retain editorial serif styling while the new operational copy uses readable sans-serif paragraphs and constrained line widths.
- Reused application fields now share font, line-height, padding, radius, border and focus treatment; auth animation, dark surface selection, local spacing and field validation remain local.
- Shared button primary is a solid plum action, secondary has a visible interactive border, focus ring is semantic, disabled/loading behavior is unchanged, and destructive presentation is available without a new component framework.
- Repeated status palette shades now use explicit semantic tokens. The dashboard was not restructured; no broad information-architecture or workspace density change was made.
- Remaining screen-specific margins and cards are intentionally retained: absent browser screenshots, a broad spacing/density pass would be speculative.

## 5. F-03 resolution — error behavior matrix

| Operation / outcome | Frontend behavior now |
|---|---|
| List history / ordinary HTTP 500, internal, protocol, route, network or unknown error | “Unable to load baseline history. Please try again.” A retry is offered. Raw details/message are not displayed. Existing rows are retained and labeled previously loaded/may be stale. |
| Compare / ordinary HTTP 500, internal, protocol, route, network or unknown error | “Unable to load this comparison. Try again to view the changes.” User retries through Compare current scope. |
| Unauthorized | Existing `/login` destination is offered for list, compare and create recovery. No new auth flow. |
| Not found | List explains history is unavailable and offers project refresh; comparison explains baseline unavailable and offers history refresh. |
| Revision conflict / stale analysis or response | Comparison tells the user the project changed and directs project refresh. Existing project revision freshness guard remains. |
| Rate limited | Wait copy is operation-specific. A numeric countdown is only rendered if `retryAfterSeconds` was actually supplied. Retry controls are disabled while that backend-provided deadline remains. |
| Known validation/size/revision/state failure during create | Safe code-specific text; no raw backend error. Known revision/state conflict discards the prepared request as before. Rate limit does not automatically retry or claim an uncertain save. |
| Ambiguous create/network/server outcome | States “couldn’t confirm whether the baseline was saved”; never auto-retries; requires a successful history refresh before explicit retry. |
| Ambiguous create then failed history read | Ambiguous warning is preserved, and an additional alert says history could not be refreshed and that the save outcome remains uncertain. Explicit retry remains disabled. |
| Ambiguous create then matching baseline found | Existing baseline selected, no retry. |
| Ambiguous create then successful history shows no exact-revision baseline | Explicit user confirmation remains required before a single retry. |

`ApiError` typed codes are the contract's existing `UNAUTHORIZED`, `NOT_FOUND`, `REVISION_CONFLICT`, `RATE_LIMITED`, etc. No backend error code, status or API contract was added. Retryable HTTP 500 remains a frontend read state; the actual baseline list endpoint issue has not been diagnosed or repaired.

## 6. F-04 resolution — marketing message

- Hero now names BriefReady as a **scope compiler for freelancers** and uses: “Capture the conversation. Compile the requirements. Protect the scope.” Copy explains source traceability, open decisions and later changes without guaranteeing protection or completeness.
- Primary CTA “Create your first project” leads to existing `/login`; secondary “See how it works” links to the existing workflow section.
- The marketing feature section explains: editable screenshot/message transcript and human review; Requirement Unit Tests, focused clarification rounds and response-impact review; and working baselines with deterministic requirement/evidence/decision comparisons and potential expansion for discussion.
- Workflow order is the real product journey. No language claims legally binding confirmation, automatic approval, guaranteed extraction, quotation/contract creation, billing or autonomous decisions.
- Salon scenario is labelled “Illustrative marketing example” and “Not live compiler output”; additional request is “for review”, not automatic scope acceptance.
- Existing product-view carousel is retained. The preview's pre-existing “Sample product views” / sample-data label remains.

## 7. Scroll behavior correction

`src/app/globals.css` contains document-wide smooth scrolling only inside `prefers-reduced-motion: no-preference`; it was therefore appropriate to add `data-scroll-behavior="smooth"` to `<html>` for Next.js scroll handling. The `themeBootScript`, `suppressHydrationWarning`, anchor sections and reduced-motion reset remain. The final production build emitted no scroll-behavior warning; this attribute change is verified in source/build, not by visual navigation.

## 8. Automated verification

Baseline verified at start: **23 files / 165 tests**. After this stage: **24 files / 171 passing tests** (six new checks in one test file). Existing files were not removed or weakened. Existing relevant eligibility, snapshot, baseline comparison and stale-revision tests remain in the suite.

| Gate | Final result |
|---|---|
| `npm run lint` | PASS; no lint diagnostics |
| `npm run typecheck` | PASS |
| `npm run check:contract` | PASS |
| `npm run test:contract` | PASS; 24 files / 171 tests. Existing intentional sanitized test diagnostics are printed to stderr; exit status 0. |
| `node scripts/check-offline.cjs` | PASS; 18 TS syntax checks, 34 invariants, 6 SQL name/RLS text checks, 17 registry checks, 10 RPC name checks. PostgreSQL and Zod runtime were not executed. |
| `npm run build` | PASS; Next.js 16.5.1/Turbopack production build, TypeScript and static generation completed; existing routes remained in the route table. |
| `git diff --check` | PASS at review checkpoint. |

No contract-check failure or test was skipped. The brief and other feature workflows were not modified. No dependency/package/lockfile changes, secrets, production mock data, API route, schema, SQL, RLS or shared contract changes are in this stage diff.

## 9. Browser/visual verification

- **NOT TESTED:** No browser render or screenshot at 390×844, 768×1024 or 1440×900. The image-rendering/browser tool is not available in this workspace.
- **NOT TESTED:** Landing, authentication, dashboard, Versions, create-baseline dialog, public questionnaire in light/dark; no keyboard/screen-reader test or measured viewport/zoom behavior.
- Browser probe: no `chromium`, Chrome, Firefox or `playwright` executable; no Playwright/Puppeteer package in project dependency resolution.
- **SOURCE VERIFIED:** explicit theme persistence and data-theme toggle remain unchanged; semantic tokens are selected by `[data-theme="dark"]` rather than by OS-triggered Tailwind `dark:` utilities. Reduced-motion and original deck source remains in place.
- **SOURCE-COMPUTED:** contrast ratios above. Not a CSS browser cascade/alpha screenshot measurement.
- The application cannot be meaningfully authenticated in-browser here; no credentials or bypass used.

## 10. Regression risks and remaining limitations

- Token utilities compiled successfully, but screen-by-screen CSS specificity, theme toggle appearance, status text wrapping, focus ring overlap and dark form controls still need visual/manual browser checks.
- A semantic foreground that meets contrast does not prove every nested element's final inherited background; CSS-in-JS/inline opacity or browser-generated controls need real rendering checks.
- The new form border is intentionally more visible than the old subtle line. Check alignment with non-form controls in both themes.
- The solid primary button changes visual weight across the app; functionality and disabled/loading semantics are unchanged, but no screenshot review was possible.
- Color token test reads authored CSS directly. It is a durable source regression test, not an automated WCAG tool.
- Automated failure tests exercise production helper mappings and reconciliation rules. No mounted React component test or real network-fault/browser interaction test was possible with existing dependencies.

## 11. Backend dependencies and deferred work

- **Unresolved:** baseline list HTTP 500. Frontend now presents an honest list read failure; endpoint, database and root-cause verification remain blocked/deferred.
- Supabase auth/session, owner authorization, actual baseline list/compare responses, questionnaire persistence and owner/public workflow remain untested against a disposable configured environment.
- No backend/API/contracts, migration, database or production data was changed or accessed.
- Deferred to later stages: mobile navigation focus containment (F-02), broader dashboard information architecture (F-05), route-level recovery boundary (F-06), duplicate GET profiling/dedupe (F-08/F-12/F-16), plan error refinements (F-15), keyboard/carousel accessibility review, and formal cross-viewport visual acceptance.
- No Stage 10D.3 work was started. Continue with targeted workflow usability/terminology and first-run hierarchy only after the D.2 visual tokens/marketing screen have been inspected in a browser.

## 12. Recommended Stage 10D.3 scope

1. Run visual comparison of light/dark landing, auth, dashboard, Versions and public questionnaire at agreed phone/tablet/desktop dimensions; tune only observed issues.
2. Test keyboard navigation through mobile menu, carousel and baseline dialog; verify focus order/announcement before implementing the audit's mobile-nav finding.
3. Evaluate whether “Needs review” terminology can replace UI-facing “Failed” labels without changing canonical verdict enum.
4. Improve first-run workflow explanation and plain-language mapping for Compiler terms; preserve all source, revision, decision, approval and uncertain-write safeguards.
5. Keep Stage 10D.3 independent of backend/DB remediation. The 500 remains a clearly communicated dependency until separately authorized and diagnosed.

## 13. Publication checklist

- Commit target message: `feat(frontend): refine semantic themes, baseline errors and product positioning`.
- Stage only the intentional frontend files, `tests/design-system.test.ts`, and this evidence report.
- Before pushing, fetch and verify the current branch still points to the expected parent; use a normal non-force push only. Do not merge or deploy.
