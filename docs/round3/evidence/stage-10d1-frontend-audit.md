# Stage 10D.1 — Comprehensive frontend product audit

**Audit-only deliverable. No application code, API, migration, dependency, authentication, or contract changes were made.** This is predominantly a source audit, not visual or browser acceptance.

## 1. Executive summary

BriefReady has a coherent plum/lavender visual identity, a real and unusually careful workflow model, and strong state-integrity affordances: source evidence can be inspected; imported transcripts require consent and attestation; scope edits use revisions; questionnaires preview impact before acceptance; baseline creation distinguishes ambiguous writes; exports use saved canonical content. The live application is more substantial than the marketing page communicates.

The highest-confidence product defect found is **dark-theme contrast in the Versions baseline dialog**: its explicit `text-amber-950`, `text-amber-900`, and `text-rose-800` utilities are not covered by the dark theme text overrides, while the corresponding warning surfaces are remapped to dark brown. The estimated contrast is only **1.20:1**, **1.38:1**, and **2.05:1**, respectively, far below WCAG AA's 4.5:1 normal-text threshold. These values are computed from the declared Tailwind default utility colors and this repository's dark-mode overrides; verify rendered cascade when browser tooling becomes available.

The strongest product risks are not a wholesale design problem. They are: an overly broad marketing story that does not quickly demonstrate the three distinctive workflows; dense, compiler-oriented language and status labels; the navigation drawer presenting itself as modal without an evident focus trap/restore; operation-specific failure messaging that can fall through to generic API text; and repeat development requests whose source behavior is explainable but not browser-measured.

No browser executable or Playwright/Puppeteer installation is available. All findings below are marked **SOURCE VERIFIED**, **INFERRED RISK**, **NOT TESTED**, or **BLOCKED**. No screenshots, responsive visual confirmations, accessibility score, Lighthouse score, or WCAG conformance claim is made.

## 2. Scope, provenance and method

- Checkout inspected: branch `arena/f32e8f5e-briefready`, local HEAD `9a63ae52a3347dab87daacf5c28de34052d339c0`; the checkout has accumulated Round 3 modifications and untracked files. Remote `origin` is `https://github.com/vinit-kumar-011/BriefReady.git`, whose active branch currently advertises `cc796aad917b82a5fe736d3dc216129c0dd0a55c`. This audit does not reconcile or alter those states.
- The historical Stage 9/10A source claims were checked against current files where relevant, not assumed from commit names.
- `npm ci` was required because tooling was initially absent. It installed from the lockfile; no source/dependency manifests were changed by this audit.
- Source inspection covered every `src/app` route, all reusable components, CSS/theme/motion files, request/state hooks and error mapping. Browser executables and browser automation package resolution were checked.
- A reported HTTP 500 from baseline retrieval is treated as an unresolved dependency. It was not reproduced or repaired.

### Evidence labels

- **SOURCE VERIFIED** — directly established by current source or command output.
- **INFERRED RISK** — plausible user/performance/accessibility impact based on source, not reproduced in a browser.
- **NOT TESTED** — requires browser/device/screen-reader/live environment.
- **BLOCKED** — dependent on unavailable backend/runtime access.

## 3. Complete page and component inventory

| Surface | Implementation files | Purpose, available states and principal interactions |
|---|---|---|
| Marketing landing | `src/app/(marketing)/page.tsx`; `components/marketing/{Navbar,Hero,HeroIllustration,Workflow,Features,DashboardPreview,Benefits,CtaBanner,Footer,PageDecor,HeroDecor,Sparkle,SectionPill,AvatarPlaceholder}.tsx`; `product-view-deck.css` | Intro, sample product-view carousel, six-step story, benefits, CTA/footer. Navigation anchors, carousel previous/next/dots and reduced-motion alternative. Mostly static/sample content; no live project data. **SOURCE VERIFIED; visual output NOT TESTED.** |
| Root document/theme | `src/app/layout.tsx`, `src/app/(marketing)/layout.tsx`, `src/app/globals.css`, `src/styles/{theme,motion,app-shell}.css`, `src/lib/theme.ts`, `components/layouts/fonts.ts` | Metadata, theme boot, fonts/tokens, light/dark and motion. Root document has `lang` and theme hydration handling, but no `data-scroll-behavior` attribute. **SOURCE VERIFIED.** |
| App shell/topbar | `components/layouts/{AppShell,NavLinks,MobileNav,nav-items}.tsx`; `components/brand/{BrandLogo,BrandMark}.tsx`; `components/ui/ThemeToggle.tsx`; `components/auth/SignOutButton.tsx` | Skip link, primary links, compact mobile drawer, theme toggle and sign-out. States: open/closed, current route/hash, light/dark. Mobile drawer has Escape/close/backdrop behavior. **SOURCE VERIFIED; keyboard behavior NOT TESTED.** |
| Authentication | `src/app/login/{page,layout}.tsx`, `components/auth/AuthPage.tsx`, `src/app/auth/callback/route.ts` | Sign-in/sign-up/password visibility, inline status/errors, email confirmation, callback handling. No auth bypass present in inspected flow. **SOURCE VERIFIED; live auth NOT TESTED.** |
| Dashboard/project list | `src/app/dashboard/page.tsx`; `components/dashboard/{JobsDashboard,DashboardPanels,StatFilterCards,JobsToolbar,JobList,JobRow,JobListSkeleton,StatFilterSkeleton,EmptyState,ErrorPanel,VerdictBadge,CreateJobDialog}.tsx`; `hooks/use-jobs.ts` | Summary counts/filters/search, priority project, response and activity panels, grouped project list; loading/error/empty/no-match states; create/refresh/open project. **SOURCE VERIFIED; dashboard density and responsive layout NOT TESTED.** |
| New project | `src/app/jobs/new/page.tsx`, `components/projects/CreateProjectForm.tsx`, `components/dashboard/CreateJobDialog.tsx` | Create titled project; validation, rate-limit wait, uncertain create state, retry/dashboard check. **SOURCE VERIFIED.** |
| Project shell/overview | `src/app/jobs/[id]/page.tsx`, `components/projects/ProjectWorkspace.tsx`, `ProjectOverview.tsx`, `ActivityTimeline.tsx`, `hooks/useProject.ts` | Project header/breadcrumb/CTA, six query-string tabs, revisions, response state, stale/unavailable/access-denied/missing states, focus deep links. Overview journey, metrics, diagnostics and quick actions. **SOURCE VERIFIED.** |
| Sources and transcript | `components/projects/SourcesTab.tsx`, `ConversationImport.tsx`, `lib/conversation-image.ts` | Original text, clarifications, source library/speaker, screenshot preview/validation, consent, editable/reorder/split/merge/delete transcript, attestation, import; explicit client-source selection before compile. **SOURCE VERIFIED; provider/browser NOT TESTED.** |
| Compiler/ledger | `components/projects/CompilerTab.tsx`, `ScopeDialog.tsx`, `shared/ScopeChangeWarning.tsx` | Diagnostics, source quote highlighting, requirement ledger/status filter, tests/boundaries, review/amend/propose/resolve/reopen dialogs and uncertainty safeguards. **SOURCE VERIFIED; long-ledger usability NOT TESTED.** |
| Questions/adaptive clarification | `components/projects/questions/{QuestionsTab,PrepareQuestionnaireDialog,ResponseReviewDrawer,ShareQuestionnaireDialog,Modal,model}.tsx`; `lib/brief/clarification-preparation.ts` | Canonical open questions, plan/recommendations/round history, choose/preview/publish, one-time link, incoming answers, server impact preview, accept/dismiss/revoke and next-round replacement. **SOURCE VERIFIED; live API workflow NOT TESTED.** |
| Public client questionnaire | `src/app/q/{page,layout}.tsx`, `components/questionnaire/{QuestionnairePage,QuestionnaireHeader,QuestionnaireIntro,QuestionnaireLoading,QuestionnaireUnavailable,QuestionnaireError,QuestionnaireFooter}.tsx` | Public form loading/ready/unavailable/error/received; required radio/text answers, submit, rate limit, ambiguous result/link-status recovery. **SOURCE VERIFIED; separate browser context NOT TESTED.** |
| Brief/export/print | `components/projects/brief/{BriefTab,BriefExport}.tsx` | Saved brief, outline, title/order edit with document revision, safe reply/client questions, copy fallback, Markdown/text download, print/PDF. **SOURCE VERIFIED; browser print/export NOT TESTED.** |
| Versions/baselines | `components/projects/versions/{VersionsTab,model}.tsx` | List/create/select baseline, unresolved acknowledgement, comparison filters, included/pending/provenance/test deltas, stale comparison, uncertain-create recovery. **SOURCE VERIFIED; known retrieval 500 BLOCKED.** |
| Not-found/error/loading boundaries | Next route tree plus questionnaire-specific states | No custom `src/app/error.tsx`, `global-error.tsx`, `loading.tsx`, or `not-found.tsx` was found. Local surfaces do provide some component-level loading/error UI; framework default fallback covers unmatched route. **SOURCE VERIFIED.** |
| Additional interaction surfaces | `components/ui/app-button.tsx`; `lib/dashboard/errors.ts`; `lib/api-client/index.ts`; `styles/motion.css` | Shared button states, error classification and transitions. **SOURCE VERIFIED.** |

## 4. Existing strengths worth preserving

1. The product's source → reviewed requirement → test → clarification → brief chain is represented in real workspace screens rather than only a static dashboard.
2. Conversation image consent is explicit; local preview and editable speaker-labelled segments precede explicit import attestation. The image is not presented as proof of client agreement.
3. `SourcesTab` makes client attribution and explicit source selection prerequisites for compilation; evidence snippets are checked against stored source text before highlighting (`CompilerTab.tsx:18–29`).
4. Scope edits and presentation edits distinguish scope and document revisions; stale preparation is surfaced instead of silently accepted (`ScopeDialog.tsx`, `BriefTab.tsx:54–75`).
5. Response review clearly says submission alone does not resolve scope; acceptance is explicit and based on server impact preview (`ResponseReviewDrawer.tsx:14–34, 93–115`).
6. Baseline UI labels snapshots as working baselines, disclaims legal/client approval, preserves ambiguous create recovery, and separates pending requirements from included changes (`VersionsTab.tsx:220–255`).
7. `useProject` includes request ordering, project epoch, one-write lock, stale snapshot blocking, cooldown handling and no automatic write replay (`hooks/useProject.ts:59–73, 84–111, 157–196`).
8. Reduced motion is intentionally considered for global motion, focus scrolling, and the signature marketing deck (`styles/motion.css:22–46`, `ProjectWorkspace.tsx:51–53`, `DashboardPreview.tsx:119–134`).
9. Existing component language often correctly qualifies “compiled” as configured checks passing, not completeness or legal agreement (`CompilerTab.tsx:60–62`, `BriefExport.ts:32–36`).

## 5. Critical findings

No P0 inability to complete a core workflow was proven from source alone. The P1 items below need attention before a polished public demo. Backend 500 remains a blocker, not a frontend repair item.

### F-01 — Dark-theme warning/error text remains low contrast in Versions dialog

- **Priority:** P1 · **Surface:** Versions → baseline creation dialog · **Evidence:** SOURCE VERIFIED + calculated from declared tokens/utilities; rendered cascade NOT TESTED.
- **Files/lines:** `src/components/projects/versions/VersionsTab.tsx:251–254`; `src/styles/theme.css:52–59`.
- The unresolved warning uses `text-amber-950 bg-amber-50`, the status uses `text-amber-900`, and invalidated prep uses `text-rose-800`. Dark mode remaps amber/rose backgrounds to `#43301c`/`#492331`, but text override selector covers amber only through `-800`, rose only `-700`; these higher shades remain dark default colors.
- Contrast estimates: amber-950 `#451a03` / dark amber panel `#43301c` = **1.20:1**; amber-900 `#78350f` / `#43301c` = **1.38:1**; rose-800 `#9f1239` / dark surface `#241b31` = **2.05:1**. Normal-size WCAG 2.2 AA target is 4.5:1. These are source-derived color calculations, not browser sampling.
- **Impact:** Important baseline recovery/acknowledgement instructions become difficult to read in dark theme.
- **Root cause:** Incomplete semantic color override coverage in theme CSS.
- **Proposed fix:** Prefer named semantic warning/error foreground/background utilities that have explicit light/dark token pairs; cover all used shades if keeping palette utilities. Verify generated CSS specificity and all theme combinations.
- **Complexity:** S · **Regression risk:** M (shared token changes) · **Backend dependency:** None.
- **Acceptance:** Every text/background combination used by warning/error/status UI measures ≥4.5:1 (or 3:1 for qualifying large text); test explicit light/dark toggle independent of OS preference.

### F-02 — Mobile navigation declares a modal but lacks visible focus containment/restore

- **Priority:** P1 · **Surface:** App shell at mobile widths · **Evidence:** SOURCE VERIFIED for implementation; keyboard defect INFERRED, must test.
- **File/lines:** `src/components/layouts/MobileNav.tsx:17–24, 48–76`.
- The drawer is a custom `<aside role="dialog" aria-modal="true">`; Escape listener and close buttons exist, but source shows no initial focus transfer into the drawer, focus trap, return-to-trigger behavior, or inert/hidden background. Marking `aria-modal=true` while background controls remain in the document risks assistive-technology and keyboard users reaching content outside the modal.
- **Impact:** Navigation can lose focus or let keyboard focus escape the announced modal.
- **Root cause:** Custom overlay rather than native modal dialog or complete modal focus management.
- **Proposed fix:** Use native `<dialog>` or add tested focus trap, initial/restore focus, background inertness, and scroll management. Do not change layout until keyboard test confirms.
- **Complexity:** M · **Regression risk:** M · **Backend dependency:** None.
- **Acceptance:** Keyboard-only test enters drawer, traverses only drawer controls, Escape/backdrop closes, focus returns to menu trigger, screen reader exposes correct name/state.

### F-03 — Baseline read errors are not fully operation-specific

- **Priority:** P1 · **Surface:** Versions baseline history and comparison · **Evidence:** SOURCE VERIFIED; reported 500 BLOCKED/NOT REPRODUCED.
- **Files/lines:** `src/components/projects/versions/VersionsTab.tsx:22–26, 80–100, 103–125, 192–208`.
- Read errors for unauthorized, not-found, temporary-unavailable and network receive specific copy. Other codes pass `ApiError.message` straight to the interface. The reported baseline retrieval HTTP 500 is not reproduced in this audit; source alone cannot establish its payload or exact UI sentence. The component itself does not state that a change failed to save for a list read, but an unexpected generic/server message can leak into that read context.
- **Impact:** Users may misinterpret read availability as mutation status, or receive backend-sounding/internal generic wording. They may retry the wrong operation.
- **Root cause:** Read handler maps only a subset of codes; unrecognized codes use generic `details`/message.
- **Proposed fix:** Add operation-specific read error mapping (including INTERNAL/HTTP 500) such as “Couldn’t load baseline history. No baseline was created or changed by this read. Retry loading.” Keep mutation outcomes separate and never imply save success/failure unless known.
- **Complexity:** S · **Regression risk:** L · **Backend dependency:** None for frontend copy; diagnosing/fixing endpoint 500 is backend-dependent and explicitly deferred.
- **Acceptance:** Simulated 401/403/404/409/429/500/503/network cases produce read-appropriate actionable text; no read error claims a mutation may not have saved; known 500 remains visible as retrieval failure until backend is repaired.

### F-04 — Public marketing story undersells the working differentiators and mismatches journey language

- **Priority:** P1 · **Surface:** Landing page / first 30 seconds · **Evidence:** SOURCE VERIFIED, judge comprehension INFERRED.
- **Files/lines:** `src/app/(marketing)/page.tsx:18–32`; `components/marketing/Hero.tsx:17–29`; `Workflow.tsx:7–14`; `Features.tsx:18–38`; `DashboardPreview.tsx` sample views.
- Hero says “capture, verify and structure client requests with AI-powered clarity”; workflow describes “Get client confirmation” and compile. Live experience includes screenshot transcript review, evidence-backed requirement decisions, adaptive question rounds, and stable-ID baseline comparisons. Those innovations are not named in the six-step story. “Get client confirmation” risks implying a stronger client agreement than the product actually establishes; the live product correctly disclaims that elsewhere.
- **Impact:** A judge may see a generic AI brief generator and miss the actual workflow; language risks overpromising confirmation.
- **Root cause:** Marketing narrative is broader/older than evolved product and conservative scope semantics.
- **Proposed fix:** Keep visual identity but rewrite hero/subhead and workflow to state capture → human verification → deterministic checks → client clarification → change comparison → brief; make screenshot, evidence and baseline comparison visible in the first fold/deck, with explicit non-legal/non-agreement language.
- **Complexity:** M · **Regression risk:** L · **Backend dependency:** None; copy must stay faithful to implemented routes.
- **Acceptance:** Independent first-time evaluator can explain the three distinctive workflows within 30 seconds; marketing copy matches actual UI and never promises client sign-off or guaranteed accuracy.

## 6. Page-by-page design and UX audit

| Surface | Observations and states | Findings / classification |
|---|---|---|
| Landing and navigation | **SOURCE VERIFIED:** Hero CTA, anchors, six-step workflow, benefits/CTA/footer, product-view carousel. Strong editorial serif headline, plum CTA, product-themed sample deck. `Features.tsx:29–35` points to `#about`, which exists in Benefits. FAQ anchor exists in nav; verify matching target via source/runtime before assuming. | F-04. Mock views communicate layout, not real generated output; label sample/mock visibly in product demo to avoid “live functionality” inference. Static only; animation not visually checked. |
| Auth | **SOURCE VERIFIED:** combined login/signup mode, password show/hide, inline messages, busy lock, callback error copy. Labels/autocomplete present. | Strong basic form. Auth failure text intentionally avoids exposing provider detail. Test 200% zoom, screen-reader announcement and error focus; no live authentication. |
| Dashboard/list/create | **SOURCE VERIFIED:** 4 clickable stat filters, toolbar, priority project with blocker/evidence/next step, grouped list, responses/activity panels, create form/dialog; empty/no-match/error/loading paths. | F-05 dashboard density. Four stat cards duplicate some grouped counts and create tall first screen alongside priority card + two side panels. Proposed hierarchy: one primary next-action/response strip, concise counts, then projects; make panels collapsible/secondary at smaller heights. Do not infer actual overflow without browser. “Failed” filter vocabulary is inconsistent with `Needs review` card. |
| New project | **SOURCE VERIFIED:** title-only creation explicitly avoids AI call; validates, protects duplicate submit, shows ambiguous outcome and tells user to check dashboard. | Good safe mutation feedback. First-time workflow starts with a modal/form rather than a visible onboarding explanation; empty state could explain why create → add source → verify. |
| Project overview | **SOURCE VERIFIED:** action-dependent CTA, four metrics, three-stage project journey, diagnostics and activity. | Strong orientation but includes multiple card blocks and duplicate next-action/quick-action concepts. Its journey omits Versions/baseline and shows “Clarify” without completion state; could mislead progression. Keep current state source-derived. |
| Sources/transcript | **SOURCE VERIFIED:** explicit upload consent, selected local preview, speaker assignment, segment editing and attestation. Existing manual text still available. | Interaction controls inside transcript use small non-`min-h-11` button classes (`ConversationImport.tsx:97`), likely short touch targets on phones; source risk, measure. Long form is vertically dense; group core edit controls and make destructive segment delete clear. Add upload-progress/keyboard mobile validation in browser. |
| Compiler/ledger/evidence | **SOURCE VERIFIED:** blocker/warning diagnostics, filters, evidence pane, requirement unit tests, boundaries and scope dialogs; source text matches quote before highlight. | Useful proof chain, but several dense sections repeat the same test/decision concepts. “Requirement unit tests”, test IDs, owner/priority, boundary flags and state taxonomy are intimidating. Preserve canonical data; layer plain-language summary with progressive detail. Long requirements have `break-words`, ledger no virtualization. |
| Questions/adaptive plan | **SOURCE VERIFIED:** recommendations, round history, selected question cap, preview, transient share URL, response impact preview and explicit accept/dismiss. | High interaction density: plan, stats, decision list, questionnaire, incoming responses, current link/history, likely multiple vertically stacked cards. Need section summary/collapse and distinguish “recommended” from required without dropping safety. Request plan effect is active while the component remains mounted hidden (F-08). |
| Public client questionnaire | **SOURCE VERIFIED:** separate route, required answers, loading/unavailable/error/received states, disables uncertain duplicate submit and offers link-status check. | Simple, focused client path. Public form not tested at narrow widths, larger text, keyboard or independent browser context. Verify long wording and validation under 320px. |
| Response review | **SOURCE VERIFIED:** actual server projection, clearly says nothing applied before acceptance, unknowns remain unresolved, explicit two-step accept/dismiss. | Preserve. Confirm modal stack focus and whether accept confirmation dialog close/return focus behaves correctly. |
| Brief | **SOURCE VERIFIED:** saved-only edit model, document revision guard, outline, blocker/warning disclosures, copy/manual fallback, Markdown/text/print. | Good integrity model. The page repeats card surfaces and full brief text. On print, CSS hides non-brief content; test page breaks, dark theme and very long sections. Copy status has `aria-live`; error message/status semantics should be tested. |
| Versions | **SOURCE VERIFIED:** baseline list/create eligibility, unresolved acknowledgement, immutable snapshots, compare filters, provenance and test details, stale/ambiguous recovery. | F-01 dark palette and F-03 operation-specific errors. Dense comparison expands multiple detail grids and long IDs (`VersionsTab.tsx:242–245`); consider progressive disclosure. `base` prop appears mostly for cross-links. HTTP 500 is unverified and must remain backend dependency. |
| Empty/loading/error and not found | **SOURCE VERIFIED:** component states exist in dashboard, project workspace, versions and public form. No custom Next error/loading/not-found boundary files found. | F-06 add minimal route-level error/loading recovery boundaries for failures that escape local handlers; no need for redesign. Empty/partial-state browser review remains pending. |

## 7. Design-system audit

- **Identity:** Plum/lavender, editorial Georgia display face plus Arial/system sans, rounded cards and restrained line/shadow treatment are recognizable and coherent enough to preserve (`globals.css:42–58`; `app-shell.css:1–3`). Marketing has some hard-coded violet/white values whereas app surfaces use tokens; this creates a slightly separate brand expression, not evidence for replacing the identity.
- **Hierarchy:** Large serif section headings and clear primary buttons help scanning. In data-heavy areas, large 20–24px headings plus repeated rounded cards overemphasize each subsection equally. Introduce a smaller set of page-level / section-level / data-row tiers rather than shrinking everything.
- **Typography:** Georgia/Arial is dependable and fast, but marketing mixes `font-serif`, `font-display` and literal `font-serif` in sample cards; normalize usage to existing semantic font roles. 10–12px labels appear in dashboard and marketing preview (`StatFilterCards.tsx:19–21`, `DashboardPreview.tsx:13–18`); keep tiny metadata secondary, not essential instructions.
- **Color:** Semantic token palette exists; theme CSS remaps common red/amber/green shades. F-01 is a specific missing shade mapping, not a systemic claim that all dark mode fails. Status chips include icon/text, so status is not conveyed by color alone (`VerdictBadge.tsx:7–20`). Run actual contrast checks on remaining bespoke marketing combinations.
- **Spacing/components:** Shared `card` and `button` strings provide some consistency (`ProjectOverview.tsx:8`, `SourcesTab.tsx:10`); many individual utilities remain. Audit-only recommendation: document existing spacing/radius/shadow roles, then consolidate only repeated values with evidence. Avoid a wholesale component framework.
- **Visual noise:** The dashboard has counts, priority diagnostic mini-panels, status groups, activity and response cards. Question and Versions pages similarly favor card-per-section. There is no evidence to remove the hero illustration or product deck; the deck is distinctive and responsive by CSS, though its runtime appearance is unverified.
- **Themes:** Theme boot follows saved preference then system preference (`lib/theme.ts:2–9`); semantic token parity is thoughtful. F-01 exposes unhandled utility shades. Test theme toggle independently of OS because CSS `dark:` and `[data-theme=dark]` can have different trigger semantics.
- **Shadows/borders/icons:** Most workspace cards use common `rounded-card`, `border-line`, `shadow-card`; Lucide icons are largely consistent. Marketing adds several glow/blur ornaments (`AuthPage.tsx:66–74`, Hero decor) which are decorative; ensure contrast and content remain dominant at small viewports.

## 8. UX workflow evaluation

### Freelancer journey

1. **Create:** short title-only flow; safe duplicate protection, but product value not strongly explained at creation.
2. **Capture:** manual text path and screenshot capture coexist. Screenshot needs explicit provider consent; file stays local until request. This is a good trust affordance but may be unfamiliar and should be introduced with a concise “what leaves your browser” explanation already present beside control.
3. **Review extraction:** edit each segment, identify unknown speaker, attest. Reviewer control semantics are safe, but many edit buttons make this crowded.
4. **Compile/review:** diagnostics and source highlight connect findings to evidence. “Requirement Unit Tests” and “Assumption Firewall” are product language; explain in plain terms at first use. “Show” links need clear target focus; `ProjectWorkspace` includes focus deep links.
5. **Resolve uncertainty:** scope dialog captures evidence, status, disposition, boundary flags and acknowledgement. It is robust but exposes internal taxonomy (feature keys, boundary flags, dependencies) to ordinary freelancers; default view should prioritize plain words and let advanced details expand.
6. **Questionnaire:** explicit selection/preview/publish is safe. Disabled actions should continue to explain whether blocked by open link, no eligible items, stale revisions or permissions; current `hint`/inline guidance provides some explanations.
7. **Response/recompile:** acceptance and dismiss are explicit, server preview is not fabricated. Good safety. Refresh affordance and changed test effects should be easy to find.
8. **Brief:** saved content and export choices are clear; edit is limited to title/order, not content. The user should understand the brief is a structured snapshot and not legal sign-off; current disclaimers do this.
9. **Baseline/compare:** language accurately says “working baseline”. Comparison includes many low-level test fields; summary-first comparison would reduce cognitive load.

### Client journey

Public route is isolated from owner workspace, limited to a short set of required questions, says freelancer will review answers, and handles submitted/uncertain result states. This is appropriately cautious. Missing browser evidence: actual separate device/browser context, stale/revoked link handling, long labels, mobile keyboard/viewport resizing, focus and public-page theme. Explain whether answer submission means “received for freelancer review”, not accepted scope (current success text does).

### State clarity

Loading/empty/error states are present but inconsistent in shape and announcement. Baseline history shows a separate load phase; plan uses inline “Loading compiler plan…”; project shell shows broad alerts. Establish a small common set of inline status/banners/skeleton patterns while preserving distinct semantics. Ensure errors do not erase saved snapshots unless auth explicitly clears private data.

## 9. Error-state and resilience audit

| Error class | Current source behavior | Audit conclusion |
|---|---|---|
| Read failure | Dashboard retains old state in hook but hides data when `error || loading` (`JobsDashboard.tsx:46–51`); project read keeps snapshot, marks stale/blocks writes (`useProject.ts:84–109`); baseline list has loading/error phases and retry (`VersionsTab.tsx:80–125, 227–230`). | Generally good integrity. Baseline 500 message mapping gap is F-03. Dashboard comment says hide data; stale list may be retained in state but not displayed. Consider explicit “previous data hidden due to refresh failure” only if this accurately describes UI. |
| Validation failure | Forms show field/inline validation and user action feedback. | Keep field association, focus invalid control and announce dynamically; browser test needed. |
| Authentication failure | Error classifier, sign-in links; project distinguishes unauthorized/missing; session reset clears cached list. | Good separation in key flows; audit sign-out/expired session with real auth later. |
| Authorization/foreign resource | UI copy may say access unavailable; server remains authoritative. | Frontend cannot prove owner isolation. No client-side authorization assumption identified. |
| Revision conflict/stale | Project hook explains project changed and reconciles; dialog and prepared actions require refresh/review; stale comparison marked. | Strong. Ensure copy differentiates current mutation conflict from a prior save. |
| Known failed mutation | `useProject` has explicit `REJECTED` and `SETTLED` categories and reloads known settled errors (`useProject.ts:25–29, 176–193`). | Good starting taxonomy; several independent widgets still use generic code/error paths. |
| Ambiguous mutation | Project hook blocks until read; baseline creation has explicit no-auto-retry and history verification; public form marks uncertain and “Check link status”; create-job asks to check dashboard. | Strong pattern worth standardizing. |
| Provider failure | `AI_UNAVAILABLE` copy says saved source is kept; extraction catch tells refresh/check unclear outcome (`useProject.ts:38–40`, `ConversationImport.tsx:73–74`). | Appropriate but actual provider failure not tested; image draft and saved-source paths should distinguish no write from saved-before-analysis. |
| Rate limit | Countdowns in dashboard/project/questionnaire actions. | Good; status announcements/copy consistency need screen-reader test. |
| Network/protocol failure | Classifier and block/reconcile behavior; generic `ApiError.message` remains in some widgets. | F-03; add operation-aware mapping rather than blanket generic copy. |
| Route-level render error | No custom Next error boundary files. | F-06. Component error state cannot catch render exceptions; add bounded fallback/report/retry UI later. |

## 10. Accessibility audit (WCAG 2.2 AA-oriented source review)

### Verified source strengths

- Main app shell skip link (`AppShell.tsx:14–19`), main landmarks and named nav landmarks.
- Visible focus style globally (`globals.css:69`) and on several controls.
- Native `<dialog>` is used for project creation and reusable modals; creation focuses title and prevents closing during request (`CreateJobDialog.tsx:31–41, 81–93`). Reusable Modal uses `showModal()` and close button (`questions/Modal.tsx:4–15`).
- Form labels are present for many fields; status/errors frequently use `role=status`/`role=alert`.
- Theme toggle uses label + pressed state (`ThemeToggle.tsx:11–22`); reduced-motion CSS is globally present.
- Requirement/verdict chips often include text and icon, not only color.

### Findings and limits

- **A11Y-01 (P1; same as F-02):** mobile custom `aria-modal` lacks visible focus trap/restore and background inerting. Source verified; impact inferred until keyboard/screen-reader run.
- **A11Y-02 (P1; F-01):** dark warning text contrast fails source-derived ratios as above.
- **A11Y-03 (P2):** diagnostic/update messages use many `role=alert`; repeatedly mounting/updating multiple alert regions can produce noisy announcements. Some status-only content such as changing countdowns may not announce urgency consistently. Review roles and live-region timing with screen reader.
- **A11Y-04 (P2):** several controls in transcript editing have `px-3 py-2` and no min-height (`ConversationImport.tsx:97`), likely below the 24×24 CSS-pixel WCAG 2.2 AA minimum when spacing exception is absent; actual target bounds not measured. Aim for 44px comfortable touch targets.
- **A11Y-05 (P2):** question-plan text includes raw `testId` (`QuestionsTab.tsx:171–173`), and Compiler surfaces owners/priority/status terms. This is not inherently inaccessible but raises comprehension/cognitive load; use human-readable summary and hide identifiers from default accessible name.
- **A11Y-06 (P2):** focus deep links use smooth scroll when preference permits and focus targets programmatically (`ProjectWorkspace.tsx:39–56`). Good intent; check nested scroll containers and whether `scrollIntoView` lands visibly below sticky app header.
- **A11Y-07 (P2):** carousel uses aria-roledescription and slide semantics, live label and previous/next; no auto-advance found. Check arrow key names, disabled semantics (`aria-disabled` rather than disabled) and hidden slide focusability (`DashboardPreview.tsx:147–191`). Hidden slides use `aria-hidden`, but actual focus descendants/keyboard interaction require browser test.
- **A11Y-08 (P2):** text-resize and zoom, 320px, forced colors, high contrast, radio group semantics, error-label linkage and focus order are untested.
- Do not report WCAG conformance or score from source scan.

### Contrast calculations

Color calculations use declared Tailwind palette values and authored theme substitutions, not actual browser screenshots. Dark colors are sampled directly from `src/styles/theme.css:12–24, 52–59`; the inherited/default utility colors are identified by current Tailwind v4 defaults. Contrast: amber-950 on dark amber surface 1.20:1; amber-900 on same 1.38:1; rose-800 on dark surface 2.05:1. Correct semantic warning override (`#fcd38b` on `#43301c`) is 8.84:1; red-pink `#fda4af` on rose dark surface `#492331` is 7.08:1. Light red-700 `#b91c1c` on `#fef2f2` is 5.91:1; amber-800 `#92400e` on `#fffbeb` is 6.84:1. Those examples pass normal text but do not constitute exhaustive contrast audit.

## 11. Responsive audit

**No viewport was visually rendered.** Items below are source-based predictions to validate at requested widths 320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920px.

| Range | Predicted behavior/risk | Verification needed |
|---|---|---|
| 320–390 | Workspace tabs intentionally horizontal-scroll (`ProjectWorkspace.tsx:133–145`); 6× label/icon items can obscure selected tab affordance. Source library + form uses one column until `lg`; transcript action row flex-wraps but controls appear short. | Ensure no body overflow, tab active state visible, keyboard scroll and selected-tab discovery; test virtual keyboard and 200% text. |
| 390–430 | Marketing nav switches from short “Start” below 400px to “Get Started” above (`Navbar.tsx:36–41`); likely deliberate but breakpoint may cause abrupt width change. Carousel nav buttons use negative horizontal offsets (`DashboardPreview.tsx:183–184`). | At 390/430 inspect overlap, clipped arrow controls and mobile menu popover within viewport. |
| 768 | AppShell still wraps links in one line (`lg` begins later); workspace may remain phone/tablet horizontal-scroll. | Verify topbar wrap height, touch target spacing and scrolling. |
| 1024 | `lg` two-column compiler/source and comparison layouts activate; content area may leave constrained columns with long text. | Test long requirement titles, source text, answers, diff cards and modal widths. |
| 1280–1440 | Dashboard switches to 1.85:1 columns at `xl`; cards may be broad and densely populated. Brief uses sticky outline/sidebar. | Verify sensible line length and sticky overlap under topbar. |
| 1920 | Main shell max-width 1600 (`AppShell.tsx:22, 40`); likely bounded, but marketing sections cap at 1100/1200/1320. | Check centering and typography/negative whitespace. |

**Strengths in source:** `min-w-0`, `break-words`, overflow-x scrolling and responsive column changes are used extensively; dialog widths use viewport-based max widths; image preview max-width 100%. **Not visually verified:** tables (none identified as a major grid table), focus when horizontal scrolling, keyboard viewport resize, and 320px content clipping.

## 12. Motion and interaction audit

- The stacked product deck is a real, purposeful interaction with next/previous shuffle, depth layer, index dots, no perpetual auto-advance, and reduced-motion immediate state switch (`DashboardPreview.tsx:100–134, 147–191`; `product-view-deck.css:1–59`). Preserve its visible stack animation.
- CSS motion is opt-in and disabled/reduced under `prefers-reduced-motion` for global transitions/dialogs (`styles/motion.css:22–46`). Global reduced-motion override shortens all animations/transitions (`globals.css:72–74`). Theme transition also follows no-preference (`theme.css:61–63`).
- Page enter/stagger and card hover are restrained; no evidence of excessive perpetual motion. Project focus scroll respects reduced motion.
- Improvements should be state-driven and short: loading skeleton replacement, clear success/error transition, count/selection changes, baseline diff row reveal on explicit action, and subtle tab feedback. Avoid animation on every ledger item or motion that delays critical inputs.
- The product deck `aria-disabled` controls remain in tab order during transition; test activation behavior and announce active slide. Do not add auto-play.
- **Not tested:** actual animation timing, dropped frames, OS reduced-motion changes, browser layout shift, keyboard interruption.

## 13. Performance audit

- **Duplicate requests:** `useJobs` makes an initial request in mount effect (`use-jobs.ts:52–63`) and has separate refresh callback (`:30–50`). `useProject` also fetches on mount (`useProject.ts:113–148`). React Strict Mode development replay can start duplicate safe GETs because cleanup invalidates responses but does not abort the first fetch. `SelectedJobDetail` adds a separate getJob to populate the dashboard featured panel (`JobsDashboard.tsx:22–35`). The Questions tab is intentionally kept mounted hidden (`ProjectWorkspace.tsx:147–158`), and its plan effect requests when `job` changes (`QuestionsTab.tsx:79–88`). Thus development logs can show repeated project/list/plan reads. This is **SOURCE VERIFIED explanation; duplicate network count NOT TESTED**. A production defect is not established; Strict Mode effect replay is a likely development factor. Add request dedupe/cache keyed by operation/id or gate hidden feature reads on active tab, while preserving testable invalidation.
- **Request cancellation:** hooks suppress stale responses with generations/active flags, but the typed API client/request calls do not visibly accept `AbortSignal` in these callers. Network still runs after route unmount; risk is redundant bandwidth, not stale UI (INFERRED).
- **Mount cost:** Sources, Questions, Brief and Versions remain mounted hidden to preserve drafts (`ProjectWorkspace.tsx:147–158`). This keeps state but retains DOM and effects for inactive panels. Consider lazy mount-on-first-visit plus keep-mounted after visit, or explicit state owner, not prop-mirroring.
- **Derived data:** Dashboard filtering/counts use `useMemo`; ledger filters/tests are derived each render in Compiler. Typical dataset size unknown; no evidence for premature virtualization. Profile a synthetic large project before introducing virtualization.
- **Image handling:** browser creates object URL and revokes on lifecycle (`ConversationImport.tsx:32–34`); image stays local until explicit extraction. Base64 conversion is chunked (`:60–67`), reducing argument-size risk. For 2 MiB max, peak copies may still be a few multiples of input; measure before changing.
- **Fonts/images:** platform font stacks avoid external font fetch and reduce dependency/FOIT risk; marketing illustration and avatars are mostly CSS/vector placeholder. No bundle analyzer or Lighthouse executed.
- **Route prefetch:** project tabs use Next links; brief internal links use `prefetch={false}` in some repeated paths. No evidence sufficient to recommend blanket prefetch disable.
- **Build latency is not runtime latency.** The audit ran a build only; no browser/server profile, CWV or route latency measurement exists.

## 14. Terminology and hackathon evaluation

`VerdictBadge` includes an icon and description but canonical verdict label is `Failed` (`dashboard/VerdictBadge.tsx:7–20`, `lib/dashboard/verdict.ts`); dashboard toolbar still offers “Failed” (`JobsToolbar.tsx:4–6`). Stat filter card uses more approachable “Needs review” (`StatFilterCards.tsx:7`). A nontechnical freelancer may interpret “Failed” as app/project failure, not unresolved requirements. **Do not change canonical enum/API.** Present a user-facing label such as “Needs review” with helper text “Blocking scope decisions remain”; expose exact verdict only in detail/diagnostics if needed. Audit all screens for same distinction.

Scores are evidence-based judgments of the **current frontend source/presentation**, not user research or judged live demo:

| Axis | Score | Rationale |
|---|---:|---|
| Innovation | 7/10 | Screenshot-to-review flow, deterministic requirement checks, response projection and stable baseline comparison form a differentiated journey. Landing page reveals little of those mechanics in its main copy/deck. |
| Impressiveness | 7/10 | Strong branded hero and animated stacked product-view deck; workspaces show sophisticated real interactions. No actual rendered demo evidence or live data can be evaluated here; card density and unresolved dark contrast reduce finish. |
| Productiveness | 6/10 | Many safeguards and concrete workflows, but users navigate six tabs and see dense compiler vocabulary, several overlapping panels and a high information load. |
| Startup potential | 6/10 | Clear freelance pain and tangible scope artifact; UI communicates trust boundaries. Frontend alone cannot establish adoption, willingness to pay, reliability or market differentiation. |

**30-second test prediction:** A new judge can understand “turn vague client asks into a brief” from hero. It is less likely they will infer screenshot transcript review, source-grounded requirement evidence, adaptive follow-up rounds, and version comparison without navigating into the app. First fold/deck should explicitly show one synthetic scenario end-to-end and label sample content accurately.

## 15. Prioritised issue register

Complexity: S/M/L. Regression risk: L/M/H. Source references are exact current files/lines; this is a static line-numbered checkout. P0: none established.

| ID | Priority / surface | Evidence, impact and root cause | Proposed fix | Complexity / risk / backend dependency | Acceptance |
|---|---|---|---|---|---|
| F-01 | P1 Versions theme | `VersionsTab.tsx:251–254`, `theme.css:52–59`; dark semantic foreground shade gaps; 1.20–2.05:1 computed ratios. | Complete semantic warning/error pairs, prefer semantic utilities. | S / M / None | All warning/error text meets AA in actual light/dark palette. |
| F-02 | P1 mobile nav | `MobileNav.tsx:17–24,48–76`; modal role without source-visible focus trap/restore/background inertness. | Native dialog or complete tested focus management. | M / M / None | Keyboard trap/restore, Escape, screen-reader dialog test passes. |
| F-03 | P1 Versions read failure | `VersionsTab.tsx:22–26,94–99,119–124,201–208`; known 500 unresolved; unknown errors surface raw `ApiError.message`. | Read-operation error copy map; distinguish read from writes. | S / L / Backend for endpoint root cause | All read status classes have truthful retry copy; no “save failed” on fetch error. |
| F-04 | P1 marketing story | `Hero.tsx:17–29`, `Workflow.tsx:7–14`, `Features.tsx:18–38`; differentiators hidden and confirmation wording too strong. | Update narrative using only implemented features, show real-shaped sample journey. | M / L / None | Evaluator identifies screenshot, evidence, rounds, baselines within 30s; no sign-off claim. |
| F-05 | P2 dashboard density | `JobsDashboard.tsx:58–79`, `StatFilterCards.tsx:15–22`, `DashboardPanels.tsx:23–54`; four stats + featured mini-cards + grouped list + side panels. | Promote one priority and response item; de-emphasize/reduce duplicate summary blocks. | M / M / None | At 768/1280/1440 first viewport shows one clear next action without duplicated prominence. |
| F-06 | P2 app-level recovery | No app error/loading/not-found boundary files; `src/app` route tree. | Add minimal accessible route-level loading/error/not-found recovery UI. | M / M / None | Throw/render failure shows branded retry/navigation state; no blank shell; route 404 is helpful. |
| F-07 | P2 status terminology | `JobsToolbar.tsx:4–6`, `VerdictBadge.tsx:7–20`, `JobsDashboard.tsx:52–54`; “Failed” mixed with “Needs review”. | Map display copy only to “Needs review”; retain canonical statuses/contracts. | S / L / None | No UI implies service failure for unresolved scope; enum/tests unchanged. |
| F-08 | P2 duplicate development GETs | `use-jobs.ts:30–63`, `useProject.ts:113–148`, `JobsDashboard.tsx:22–35`, `QuestionsTab.tsx:79–88`, `ProjectWorkspace.tsx:147–158`. StrictMode replay and mounted-hidden consumers can add GETs; production defect unproven. | Add dedupe or active-tab gating; instrument request IDs and test prod vs dev. | M / M / None | In dev/production, each logical mount/focus produces bounded reads; stale responses still ignored; no writes auto-retried. |
| F-09 | P2 root scroll warning | `src/app/layout.tsx:10–18`, `src/app/globals.css:28–32`. Root has CSS smooth scroll but missing Next expected `data-scroll-behavior="smooth"` marker. | Add attribute to `<html>` only after confirming installed Next warning text/version. | XS / L / None | Next warning gone; reduced-motion override still disables smooth behavior. |
| F-10 | P2 mobile touch targets | `ConversationImport.tsx:97`; reorder/split/merge/delete controls use compact `px-3 py-2`, likely short target. | Use shared min-h-11 button style, group segment actions accessibly. | S / L / None | All actions meet 24px minimum (prefer 44px) at 320px and remain operable with touch/keyboard. |
| F-11 | P2 compiler cognitive load | `CompilerTab.tsx:33–90`, `ScopeDialog.tsx:132–164`; ledger + test list + boundary tests + metadata-heavy dialog. | Summary-first ledger, hide advanced flags/IDs behind progressive disclosure, keep evidence and actions proximate. | M / M / None | First-time freelancer explains included/pending/excluded and next task without translating raw keys. |
| F-12 | P2 inactive panel cost | `ProjectWorkspace.tsx:147–158`; four surfaces persist hidden; Questions effect stays live. | Lazy mount once then preserve state, or only run network effect when active. | M / M / None | Tab state survives switches; inactive tabs issue no unnecessary plan/list requests; project switch resets scoped state. |
| F-13 | P2 carousel accessibility | `DashboardPreview.tsx:147–191`; `aria-disabled` controls remain focusable; hidden slide descendants need verification. | Use native `disabled` during transition where appropriate; make hidden slide inert and test keyboard. | S / M / None | Only active slide content is keyboard/screen-reader reachable; controls announce current slide. |
| F-14 | P2 baseline comparison density | `VersionsTab.tsx:233–245`; inline minified JSX and nested cards expose many status fields/IDs. | Summary delta first; expand per requirement/test details; improve source formatting in a focused UI change. | M / M / None | Main comparison read in one scan; detail remains available, no semantic data omitted. |
| F-15 | P2 generic plan errors | `QuestionsTab.tsx:79–88,165–167`; all plan failure types collapse to one text; plan error does not expose retry button beside it. | Operation-specific safe message and explicit retry control tied to plan request. | S / L / None | Network/401/500/rate limit states actionable; stale plan never appears current. |
| F-16 | P2 dashboard request lifecycle | `use-jobs.ts:52–63`; cleanup invalidates but doesn't cancel network. | Optional request dedupe/AbortSignal after shared client supports it; do not count development double-mount as prod regression. | M / M / None | Unmount/StrictMode doesn't deliver stale state; measured request counts documented by environment. |
| F-17 | P2 dark theme parity review | `theme.css:43–60`, `VersionsTab.tsx:30`; `dark:` utility and explicit data-theme can interact. | Add palette matrix/snapshot or contrast test for used utility pairs. | S / M / None | Toggled dark mode and OS dark mode produce equivalent accessible semantic states. |
| F-18 | P3 copy action feedback lifetime | `BriefTab.tsx:36–44,239–245`; copied status is persistent until another action; fallback manual textarea could dominate. | Auto-clear success status after measured short interval; preserve keyboard focus and fallback. | S / L / None | Screen-reader announces one result, visible state doesn't become stale. |
| F-19 | P3 marketing ornaments | `Hero.tsx`, `HeroIllustration.tsx`, `AuthPage.tsx:66–74`; blur/shapes and decorative sparkle may be clutter at 320px/zoom. | Keep if they remain decorative/non-overlapping; tune only after screenshots. | S / L / None | No content overlap, no contrast loss, reduced-motion/zoom remains clear. |
| F-20 | P3 client-visible internal terms | `QuestionsTab.tsx:171–173`, `CompilerTab.tsx:47–51`; raw test IDs/priority/dependency keys visible. | Replace primary labels with human wording; keep technical IDs in details/copyable diagnostics. | M / L / None | Freelancer can explain recommendation; identifiers still available to support/debug workflows. |

## 16. Backend-independent opportunities

- Fix F-01 semantic palette coverage and add unit/source-level color token checks; follow with browser contrast sampling.
- Improve marketing copy and sample-view labels without implying live data or client sign-off.
- Align visible “Failed” labels to approachable “Needs review” while leaving enums/status contracts untouched.
- Add focused read error mapping for baseline and plan UI; do not claim the known endpoint 500 is fixed.
- Add app-level error/loading/not-found UI, touch targets, mobile dialog focus containment and tab/plan request gating.
- Reduce repeated dashboard/sidebar summaries and make compiler/Versions details progressive, not removed.
- Add `data-scroll-behavior="smooth"` only as minimal root markup adjustment after confirming Next's exact warning for this checked version; retain `prefers-reduced-motion` CSS.
- Establish design/accessibility acceptance checklist and playwright/manual browser coverage when authorized tools exist.

## 17. Backend-dependent deferred items

- **Versions `listBaselines` HTTP 500:** cause unknown; no database admin available and no backend change authorized. Frontend can classify the read failure safely and offer retry, but cannot make retrieval succeed.
- Live authentication/session expiration, owner isolation, project API responses, true request count, public questionnaire link expiry/submission and state persistence require configured Supabase/test identities.
- Actual screenshot extraction/provider failure, source import and compile journey require configured Gemini model/API and test database. No billable call made.
- Baseline atomicity, stale revision, response acceptance, questionnaire replacement and database rollback require disposable PostgreSQL; frontend visual assertions are not a substitute.

## 18. Recommended implementation sequence (proposal only)

1. **D.2 Design system and visual consistency:** close dark semantic contrast first; inventory status terms/tokens; normalize type/card/button hierarchy and improve sample labeling, without rebrand.
2. **D.3 Workflow and usability:** clarify first-run next action; reveal screenshot/evidence/adaptive/version innovations; simplify dashboard and compiler information hierarchy; reduce raw internal terminology; keep all safeguards.
3. **D.4 Accessibility and responsiveness:** native/fully managed mobile drawer focus, target sizes, 320–1920 viewport tests, focus target/header offsets, text resize and screen-reader review.
4. **D.5 Motion and interaction:** retain deck; test reduced motion and keyboard; add only meaningful feedback; no autoplay/dependency.
5. **D.6 Error handling/resilience:** operation-aware read vs mutation copy; retry and uncertain result flows; report baseline retrieval 500 as backend dependency.
6. **D.7 Performance:** capture prod/dev network traces, then dedupe/gate hidden plan reads, measure large fixture ledger and client bundle before optimizing.
7. **D.8 Browser acceptance:** authenticated owner flow + separate public client context, responsive/theme/keyboard/contrast/export, actual test DB; use Playwright only if approved and available, else documented manual protocol.

## 19. Proposed file-level implementation plan by stage

No changes in this section are authorized by this audit; it proposes review targets.

### Stage 10D.2 — Design system and visual consistency
- `src/styles/theme.css`: complete accessible semantic warning/error colors and palette mapping.
- `src/app/globals.css`: root scroll metadata/utility alignment only after validating framework warning; semantic focus/token baseline.
- `src/components/dashboard/VerdictBadge.tsx`, `JobsToolbar.tsx`, `StatFilterCards.tsx`, `src/lib/dashboard/verdict.ts`: display labels/helper text only; preserve canonical type values.
- `src/components/projects/versions/VersionsTab.tsx`, `QuestionsTab.tsx`, `CompilerTab.tsx`, `ProjectOverview.tsx`: normalize status chip and alert tokens.
- `src/components/marketing/{Hero,Workflow,Features,DashboardPreview}.tsx`: product-faithful copy, visibly synthetic mock captions and consistent display font role.

### Stage 10D.3 — Workflow and usability
- `src/components/dashboard/{JobsDashboard,DashboardPanels,StatFilterCards,EmptyState}.tsx`: dashboard priority and progressive panel hierarchy.
- `src/components/projects/ProjectOverview.tsx`, `ProjectWorkspace.tsx`: journey/progression and context-aware next step.
- `src/components/projects/{SourcesTab,ConversationImport,CompilerTab,ScopeDialog}.tsx`: plain-language first-use explanation, progressive technical details, editor control groups.
- `src/components/projects/questions/{QuestionsTab,PrepareQuestionnaireDialog,ResponseReviewDrawer}.tsx`: progressive detail and clear next action, preserving preview/consent/review safeguards.
- `src/components/projects/versions/VersionsTab.tsx`: comparison summary before detail expansion.
- Marketing route copy/labels; no claim not supported by current feature/API.

### Stage 10D.4 — Accessibility and responsiveness
- `src/components/layouts/MobileNav.tsx`: dialog focus and inert background (or native dialog).
- `src/components/projects/ConversationImport.tsx`, `ScopeDialog.tsx`, question dialogs and `VersionsTab.tsx`: target sizing/labels/error description and focus.
- `src/components/projects/ProjectWorkspace.tsx`, `CompilerTab.tsx`, `BriefTab.tsx`: focus restore/scroll offset and responsive overflow.
- `src/components/marketing/DashboardPreview.tsx`, `Navbar.tsx`: carousel hidden/inert and mobile-menu keyboard behavior.
- `src/styles/theme.css`, `globals.css`: verified contrast/focus adjustments; add tests using existing framework only if appropriate.

### Stage 10D.5 — Motion and interaction
- `src/styles/motion.css`, `src/styles/theme.css`: maintain reduced-motion and quick/consistent transitions.
- `src/components/marketing/DashboardPreview.tsx`, `product-view-deck.css`: preserve bidirectional stack; keyboard/transition state semantics, no autoplay.
- `src/components/projects/ProjectWorkspace.tsx`, dialogs, Brief copy status: state transitions with restrained motion and no surprise movement.

### Stage 10D.6 — Error handling and resilience
- `src/components/projects/versions/VersionsTab.tsx`: map read/list/compare failure by status and clarify no mutation occurred.
- `src/components/projects/questions/QuestionsTab.tsx`, `QuestionnairePage.tsx`, `CreateJobDialog.tsx`: consistent read/validation/auth/revision/settled/ambiguous copy and retry semantics.
- `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx` (or route segment boundaries): accessible fallback and recovery.
- Keep backend services/API/contracts untouched until backend restrictions lift; known baseline 500 remains explicitly unresolved.

### Stage 10D.7 — Performance optimisation
- `src/hooks/use-jobs.ts`, `src/hooks/useProject.ts`, `src/components/dashboard/JobsDashboard.tsx`: dev/prod request instrumentation and dedupe after baseline traces.
- `src/components/projects/ProjectWorkspace.tsx`, `questions/QuestionsTab.tsx`, `versions/VersionsTab.tsx`: active-tab-aware effects/lazy mount preserving drafts.
- `src/lib/api-client/index.ts`: request cancellation only if it can be added compatibly after dedicated review (audit phase does not permit this change).
- `src/components/projects/CompilerTab.tsx`: only profile large synthetic ledgers before virtualization.

### Stage 10D.8 — Browser acceptance testing
- Add no automation dependency during this audit. When approved: `tests/e2e/` (or repository-agreed existing harness), scenario fixtures using synthetic salon project, config for local authenticated environment, screenshot artifacts excluded from Git if they contain any real data.
- Cover 320/360/390/430/768/1024/1280/1440/1920; light/dark toggle and OS preference; keyboard/screen reader; dashboard → project → source/transcript → compile/evidence → questions/public link in separate context → response review → brief/export → baseline compare; offline/500/429/stale/ambiguous errors.
- Ensure test setup uses two disposable users and database; never production credentials/data.

## 20. Verification limitations and engineering checks

### Runtime/browser

- Browser automation and executable: **BLOCKED/NOT AVAILABLE**. `chromium`, `chromium-browser`, `google-chrome`, `firefox`, `playwright` were absent from executable lookup; no Playwright/Puppeteer package resolved and no browser test scripts exist.
- Visual audit: **NOT TESTED**. No screenshot/viewports rendered. All layout issues beyond source-expressed dimensions are inferred risks.
- Authentication, Supabase, Gemini, PostgreSQL and known baseline HTTP 500: **BLOCKED/NOT TESTED**. No credentials requested/read, no production DB access, no provider call.
- No Lighthouse, axe/WAVE, screen-reader run, or formal WCAG assessment. No performance/CWV result claimed.

### Commands executed

Initial invocations failed because this execution's workspace had no installed local binaries (`eslint`, `tsc`, `vitest`, `next`); `node scripts/check-offline.cjs` also failed because it expects globally installed TypeScript at `/usr/local/lib/node_modules/typescript`. After `npm ci`, the checks were rerun successfully below. This distinction is recorded rather than hiding the environment issue.

| Command | Final result |
|---|---|
| `npm ci` | PASS; 455 packages, lockfile install; npm reported 0 vulnerabilities. Peer warnings remain for eslint 10 vs plugin peer ranges. |
| `npm run lint` | PASS, no lint diagnostics emitted. |
| `npm run typecheck` | PASS. |
| `npm run check:contract` | PASS. |
| `npm run test:contract` | PASS — 23 files, 165 tests. Test output contains expected safe diagnostic logs from tests that exercise invalid response/provider output; exit status 0. |
| `node scripts/check-offline.cjs` | PASS — 18 TS syntax transpiles, 34 invariants, 6 SQL text checks, 17 registry checks, 10 RPC parameter checks. No PostgreSQL/Zod runtime. |
| `npm run build` | PASS — production Next build, TypeScript, static generation. |
| `git diff --check` | PASS at audit checkpoint (no whitespace errors). |

## 21. Audit-only repository status and publication

- Branch identity and repository URL were checked; local HEAD is the original base and there are extensive pre-existing Round 3 modifications/untracked files in this checkout. The remote active branch currently points at `cc796aad917b82a5fe736d3dc216129c0dd0a55c`; this local checkout does not contain that commit as HEAD and has the full implementation as uncommitted work.
- Only this report is intended as a new tracked addition. I did not stage, commit, push, discard, or modify any existing implementation/working-tree files. No unrelated state is included in the report commit because none was created.
- A report commit/push is **not safe** from this checkout: local branch starts at base with unrelated accumulated implementation changes, while remote has a separate newer checkpoint; pushing a report-only child of base would not be a safe fast-forward. Do not force or rewrite history. This Markdown is therefore provided as the report artifact and remains untracked at its requested path until the repository state is reconciled by the maintainer.
- No merge, deployment, backend test, production access, or application implementation work occurred.

## 22. Recommendation

Start implementation with **Stage 10D.2** and resolve F-01 first (specific failing dark-mode contrast), then F-04 (first-30-second product story) and F-03's frontend read-error classification without touching the backend 500. Follow with keyboard drawer testing and viewport evidence in D.4. Run visual acceptance before broad density/motion refinements. Keep the feature architecture, API contracts, compiler statuses, legal/trust caveats, and existing stacked-card carousel intact.
