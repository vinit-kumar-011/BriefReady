<div align="center">

<img src="assets/briefready-banner.svg" alt="BriefReady — Debug your requirements. Before you build." width="100%" />

# BriefReady

**An AI-powered Scope Compiler for freelancers and small development teams.**

Paste a messy client request. Discover hidden expectations. Clarify the decisions that matter. Build from an editable, evidence-backed project brief.

*Maximum clarity. Minimum questioning. Zero silent assumptions.*

![Status](https://img.shields.io/badge/STATUS-IN_DEVELOPMENT-0F766E?style=for-the-badge)
![Contract](https://img.shields.io/badge/CONTRACT-v4.1.2-334155?style=for-the-badge)
![Event](https://img.shields.io/badge/CODEENCODERS-2026-D97706?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-087EA4?style=flat-square&logo=react&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0891B2?style=flat-square&logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-18181B?style=flat-square&logo=shadcnui&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-167D56?style=flat-square&logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_Flash-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-568F32?style=flat-square&logo=vitest&logoColor=white)

**TEAM BYTE BENDERS · ITER, BHUBANESWAR · ROUND 2**

[Problem](#the-problem-false-clarity) · [Four pillars](#the-four-pillars) · [Demo](#see-it-in-90-seconds) · [Architecture](#architecture) · [Quick start](#quick-start) · [Handoff](#developer-handoff) · [Testing](#testing-and-verification) · [Roadmap](#roadmap) · [Team](#team-byte-benders)

</div>

> [!IMPORTANT]
> This repository's v4.1.2 baseline is a code-backed engineering kickoff package, **not a completed or deployed web application**. Offline reference checks passed; live integration and full acceptance tests are pending. Visuals are illustrative. No benchmark results or legal guarantees are claimed.

---

## The problem: false clarity

A freelancer receives this message:

> Hi, I need a modern website for my salon. Customers should be able to book appointments online. It should work on mobile. I need it ready in two weeks. Keep it affordable and easy for me to manage.

It sounds clear. But the same feature can represent very different deliverables.

```mermaid
flowchart TD
    A["Customers can book online"] --> B["Request form"]
    A --> C["Staff-approved appointment"]
    A --> D["Instant confirmation"]
    B --> E["Different business rules, effort and expectations"]
    C --> E
    D --> E
    classDef root fill:#164E63,stroke:#0E7490,color:#fff
    classDef branch fill:#DDF3F0,stroke:#0F766E,color:#153B3B
    classDef warn fill:#FFF1D6,stroke:#D97706,color:#713F12
    class A root
    class B,C,D branch
    class E warn
```

**False Clarity** describes requirements that appear agreed but conceal material differences in expectations. A one-shot brief generator may fill those gaps with plausible features the client never requested: SMS reminders, a payment gateway or a custom admin dashboard. That can contribute to rework, scope creep and disputed deliverables.

| Who is affected? | What they need |
| :--- | :--- |
| Freelancers | Clear commitments, limited scope and fewer unnecessary clarification rounds |
| Small development teams | Consistent requirements, responsibilities and completion criteria |
| Non-technical clients | Simple questions in business language rather than implementation jargon |

<div align="center">

### AI interprets. Code enforces. Humans confirm.

</div>

---

## The four pillars

<table>
<tr>
<td width="50%" valign="top">
<h3>01 · Requirement Unit Tests</h3>
<p>Stateful scope checks uncover decisions underneath apparently clear features. Each check has a stable ID, owner, priority and deterministic applicability/blocking rule.</p>
<p><code>booking.confirm</code> · <code>booking.payment</code></p>
</td>
<td width="50%" valign="top">
<h3>02 · Intelligent Decision Routing</h3>
<p>Ask clients business questions. Keep technical choices with the freelancer. Joint decisions require review.</p>
<p>“When should customers pay?” rather than “Stripe or Razorpay?”</p>
</td>
</tr>
<tr>
<td valign="top">
<h3>03 · Assumption Firewall</h3>
<p>Exact source evidence, attribution and explicit human review are required for confirmed commitments. Unsupported suggestions remain separate from agreed scope.</p>
<p>No silent promotion. No invented evidence.</p>
</td>
<td valign="top">
<h3>04 · Incremental Recompilation</h3>
<p>Accepted answers activate or deactivate dependent checks. Stable identities and dependency signatures preserve unaffected decisions and reset obsolete ones.</p>
<p>Preview the impact before applying a decision.</p>
</td>
</tr>
</table>

### Scope Boundary Checks

Clarity alone is not enough. BriefReady flags undefined quantities, revisions, post-launch support, reference-product expectations, content ownership, hosting and completion criteria. Explicit open-ended commitments such as “unlimited revisions” are flagged for review; the system does not invent replacement limits.

| Classification | Example | Treatment |
| :--- | :--- | :--- |
| 🟢 **Confirmed** | Online booking is requested | Include only after evidence and context review |
| 🟠 **Unclear** | Modern, affordable, easy to manage | Highlight and clarify |
| 🟡 **Missing** | When should customers pay? | Project active unresolved tests into the Missing view |
| 🔴 **Unsupported** | SMS reminders | Separate proposal; not an agreed or rejected feature |

BriefReady is a pre-development scope record, not a chatbot, project execution manager or contract generator.

---

## How it works

```mermaid
flowchart TD
    A["Paste client request"] --> B["Save original source verbatim"]
    B --> C["Gemini Flash: candidate extraction"]
    C --> D{"Zod schema validation"}
    D -->|Invalid| E["Source retained: retry or manual proposal"]
    D -->|Valid| F{"Evidence matcher"}
    F -->|Unsupported| G["Separate proposal list"]
    F -->|Match / ambiguity| H["Human evidence review"]
    H --> I["Scope Compiler: derive tests and diagnostics"]
    I --> J["Editable brief + checklist + safe reply"]
    I --> K["Publish 1–3 fixed client questions"]
    K --> L["Secure mobile link"]
    L --> M["Submitted answer + impact preview"]
    M -->|Accept eligible decisions| I
    M -->|Dismiss or clarify| H
    classDef core fill:#164E63,stroke:#0E7490,color:#fff
    classDef good fill:#DDF3F0,stroke:#0F766E,color:#153B3B
    classDef caution fill:#FFF1D6,stroke:#D97706,color:#713F12
    class I core
    class B,H,J good
    class E,G,M caution
```

### The compiler verdict

| Verdict | Meaning |
| :--- | :--- |
| 🔴 `failed` | Material blockers remain or no verified deliverable exists |
| 🟠 `warning` | Blocking checks pass; non-blocking uncertainty remains |
| 🟢 `compiled` | Configured checks pass; human review remains necessary |

The verdict is rule-based, not an AI confidence score. “Not sure” never resolves a test. Inactive tests never block. A failed verdict never prevents editing and copying the working draft; unresolved items remain **To be confirmed**. Pending proposals cannot silently become confirmed scope.

---

## See it in 90 seconds

<img src="assets/decision-impact.svg" alt="Illustrative Bloom Salon fixture: six initial blockers, online payment submission, then eight blockers after accepted response and dependent test activation." width="100%" />

The supplied [Bloom Salon fixture](tests/bloom-salon.json) is synthetic and generated from the reference compiler. It contains `initial`, `published`, `submitted` and `accepted` states.

1. Create the salon job and analyze its original request.
2. Review candidate requirements and select the exact supporting quotation if more than one match exists.
3. Inspect the Failed verdict; the supplied initial fixture contains six blockers.
4. Publish the payment-preference question. Open the unique URL on a phone without signing in.
5. Choose **Online while booking** and submit. Inspect the Decision Impact Preview without changing accepted scope.
6. Accept the response. The fixture moves from scope revision 3 to 4. `booking.payment` resolves; amount, refund and failed-payment checks activate as blockers, and provider choice activates as a non-blocking internal decision.
7. The fixture now has eight blockers. That is useful: the system has discovered additional work, not hidden it. The updated draft is still available to copy.
8. Open another job and verify that its scope is unaffected.

```mermaid
flowchart LR
    A["Reviewed online booking"] --> B{"Accepted payment decision"}
    B -->|Online while booking| C["Amount · Refund · Failure · Provider"]
    B -->|At the salon| D["Deactivate dependent payment checks*"]
    B -->|Not sure| E["Keep decision unresolved"]
    C --> F["Recompute verdict and brief"]
    D --> F
    E --> F
    classDef teal fill:#DDF3F0,stroke:#0F766E,color:#153B3B
    classDef amber fill:#FFF1D6,stroke:#D97706,color:#713F12
    class C,F teal
    class E amber
```

\* Assuming no independently agreed online-payment requirement. The MVP supports one shared booking/payment flow per job. BriefReady does not process payments.

### The clarification loop

```mermaid
sequenceDiagram
    participant F as Freelancer
    participant S as BriefReady server
    participant C as Client phone
    F->>S: Publish 1–3 selected tests
    S-->>F: Job snapshot + one-time share URL
    F->>C: Share link manually
    C->>S: Submit answers without login
    S-->>C: Receipt
    F->>S: Refresh job
    S-->>F: Submitted answers + impact preview
    F->>S: Accept with expectedScopeRevision
    S->>S: Atomic review RPC and recompile
    S-->>F: Updated canonical job snapshot
```

Published questions are fixed, immutable and server-mapped. One non-revoked questionnaire is allowed per job; an outdated response may be retained for history but cannot overwrite newer scope. Unknown answers stay unresolved; Other and free-text answers require manual review. Link possession is not proof of client identity.

---

## Architecture

One Next.js application, one Supabase PostgreSQL database, one shared integration boundary. No separate Python service, graph database or custom model training.

```mermaid
flowchart TB
    subgraph Browser["FRONTEND · React / shadcn/ui"]
        UI["Freelancer workspace"]
        Q["Public questionnaire"]
        AUTHUI["Sign in / sign out"]
    end
    subgraph Shared["SHARED CONTRACT · v4.1.2"]
        CLIENT["Typed API client"]
        SCHEMA["Protocol + Zod schemas"]
    end
    subgraph Server["NEXT.JS SERVER"]
        API["Route handlers + authorization"]
        AI["Gemini candidate extraction"]
        CORE["Reference compiler + invariants + templates"]
        STORE["Server-only adapters + atomic RPCs"]
    end
    subgraph Data["SUPABASE"]
        AUTH["Supabase Auth"]
        DB[("PostgreSQL / 5 tables")]
    end
    UI --> CLIENT
    Q --> CLIENT
    CLIENT --> SCHEMA
    SCHEMA --> API
    AUTHUI --> AUTH
    API --> AUTH
    API --> AI
    AI --> CORE
    API --> CORE
    CORE --> STORE
    STORE --> DB
    classDef core fill:#164E63,stroke:#0E7490,color:#fff
    classDef shared fill:#DDF3F0,stroke:#0F766E,color:#153B3B
    class CLIENT,SCHEMA shared
    class CORE,API core
```

| Layer | Owns | Never does |
| :--- | :--- | :--- |
| Gemini Flash | Candidate requirements and source quotations | Decide verdicts or mutate scope |
| Scope Compiler | Template derivation, evidence rules, verdict, brief | Make network calls |
| API handlers | Authorization, validation and orchestration | Trust arbitrary client state or mappings |
| PostgreSQL RPCs | Atomic persistence, locks and revision checks | Expose privileged writes to browser roles |
| Frontend | Render DTOs and collect inputs | Independently derive verdicts, options or database state |

### One contract, no competing interfaces

| Contract | Canonical value |
| :--- | :--- |
| HTTP contract | `CONTRACT_VERSION = '4.1.2'` |
| Stored state | `STATE_VERSION = 1` |
| Template rules | `TEMPLATE_VERSION = 1` |
| Application database | `jobs`, `questionnaires`, `responses`, `events` |
| Infrastructure database | `rate_limits` |
| Application boundary | Same-origin `/api` through shared typed client |

Direct application-table reads and writes are denied to browser roles. Supabase Auth is the only direct SDK exception. The backend must still check authenticated ownership because privileged credentials bypass RLS.

<details>
<summary><b>Explore the HTTP contract, API routes and error handling</b></summary>

### API reference

| Method | Route | Purpose |
| :--- | :--- | :--- |
| GET | `/api/jobs` | List owned jobs |
| POST | `/api/jobs` | Create job with title |
| GET | `/api/jobs/[id]` | Canonical job snapshot and history |
| POST | `/api/jobs/[id]/compile` | Save and analyze source; retry by source ID |
| PATCH | `/api/jobs/[id]` | Typed scope or presentation command |
| POST | `/api/jobs/[id]/questions` | Publish fixed questions; return job and one-time URL |
| POST | `/api/jobs/[id]/review` | Accept or dismiss whole response |
| POST | `/api/jobs/[id]/revoke` | Revoke link |
| GET | `/api/q/[token]` | Public-safe form |
| POST | `/api/q/[token]` | Submit answers; receipt only |

All requests carry `X-BriefReady-Contract: 4.1.2`. The frontend calls the supplied client, for example:

```ts
const job = await request('getJob', { id }, undefined);
```

Success and failure are versioned envelopes (illustrative excerpt):

```ts
{ ok: true, contractVersion: '4.1.2', data: /* route-specific result */ }
{ ok: false, contractVersion: '4.1.2', error: { code: 'REVISION_CONFLICT', message: '...' } }
```

The client unwraps valid success results. Branch on error codes, not message text. On stale scope, refetch; do not automatically replay mutations. On saved-source AI failure, use `savedSourceId` and the current scope revision to retry without duplicating the original. Refresh is `getJob`, never another AI compile call.

Limits: source 10,000 UTF-16 code units; title 120; answer 1,000; question 500; option label 200; max eight options; one to three published questions; request body 65,536 UTF-8 bytes. See the [shared contract](docs/00-shared-contract.md) and [runtime schemas](src/lib/contracts/schemas.ts) for exact payloads, error metadata and HTTP status rules.

</details>

<details>
<summary><b>Explore the evidence, compiler and state model</b></summary>

### Two independent revisions

| Counter | Changes when |
| :--- | :--- |
| `scopeRevision` | Actual scope change, including source append, analysis, requirement review and accepted decisions |
| `docRevision` | Title or section ordering changes |

Cosmetic edits do not change the scope revision. Material edits invalidate an outstanding questionnaire under strict Round 2 revision matching. Neither a public submission nor publication alone changes scope.

### Evidence matching

Original text is immutable. The matcher attempts an exact quote first, then conservative normalization with original UTF-16 offsets. Multiple plausible matches require human selection. A match establishes that the text exists, not that it supports the proposed interpretation. A requirement needs reviewed, attributed evidence and confirmed inclusion. No fuzzy matching or AI-generated quotes are authoritative.

### Deterministic tests

There are 18 canonical templates across generic, boundary, booking and payment coverage. The number of actual tests depends on applicable scope. Stable IDs use `${jobId}:${requirementId ?? 'project'}:${key}`; dependency signatures and template version govern answer preservation. Only reviewed, included evidence-backed requirements activate feature packs; industry keywords alone do not. The server supplies option metadata and decision states. The frontend never hardcodes its own option sets.

| Example key | Owner | Behavior |
| :--- | :--- | :--- |
| `booking.confirm` | Client | Blocking when booking is active |
| `booking.payment` | Client | Blocking when booking is active |
| `payments.refund` | Client | Blocking when payment scope is active |
| `payments.provider` | Freelancer | Internal, non-blocking |
| `boundary.revisions` | Both | Blocking when open-ended revision flag applies |

The authoritative rules are in [templates.ts](src/lib/contracts/templates.ts), [reference-compiler.ts](src/lib/contracts/reference-compiler.ts) and [invariants.ts](src/lib/contracts/invariants.ts). Persisted test states: `unresolved`, `resolved`, `not_applicable`. `submitted` is a UI overlay, not an accepted test state.

</details>

<details>
<summary><b>Explore the security model</b></summary>

- RLS on application tables; direct anonymous/authenticated application access denied; controlled server-side reads and mutations with owner checks.
- Random 32-byte URL-safe questionnaire tokens; only SHA-256 hashes stored. Share URL is returned once, not reconstructable from the hash.
- Immutable published questions, server-owned mappings, one submission per questionnaire and atomic response review.
- Same-origin mutation protection, bounded input, Zod validation, durable rate limiting and fail-closed behavior.
- Public form responses omit private scope, test mappings, tokens and owner details. Use `no-store`, `noindex` and `no-referrer`; no third-party embeds or analytics.
- Source text is untrusted data, not model instructions. No raw client text, tokens or credentials in logs.

Security behavior is a release target; real authorization and concurrency tests are still required. The database alone does not guarantee semantic evidence correctness.

</details>

---

## Technology stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Web application | Next.js App Router · React · TypeScript | Full-stack application |
| Interface | Tailwind CSS · shadcn/ui | Responsive workspace and mobile questionnaires |
| Backend | Next.js Route Handlers | Typed HTTP API and orchestration |
| Identity / persistence | Supabase Auth · PostgreSQL · RLS | Secure project isolation and transactions |
| Product AI | Gemini Flash API | Structured candidate extraction |
| Logic / validation | TypeScript · Zod | Deterministic compiler and schemas |
| Testing | Vitest | Contract and rule regression tests |
| Delivery | Vercel · Git · GitHub | Planned deployment and team collaboration |

---

## Quick start

> [!NOTE]
> The baseline does not contain a complete Next.js application or app lockfile. Scaffold once, merge the contract files, and then implement the app. Do not start five independent projects.

### 1. Clone the repository

```bash
git clone https://github.com/vinit-kumar-011/BriefReady.git
cd BriefReady
```

Use the actual repository URL if it differs. Private repository access requires an invitation. Use Node.js 22 (the preparation environment used Node 22.16.0), or the supported Node version selected for the shared app.

### 2. Bootstrap one shared app

The team lead scaffolds one Next.js App Router application with TypeScript, Tailwind, `src/` and the `@/*` alias. Preserve the supplied baseline files. Merge pinned dependencies and scripts from `package.contract.json` into the app manifest, then install common dependencies:

```bash
npm install
npm install @supabase/supabase-js @supabase/ssr @google/genai
```

Commit one lockfile. Set up shadcn/ui in the shared app. Use `npm ci` for subsequent clones only after the lockfile is committed.

### 3. Environment configuration

```bash
cp .env.example .env.local
```

PowerShell alternative: `Copy-Item .env.example .env.local`.

| Variable | Visibility |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only |
| `GEMINI_API_KEY` | Server only |
| `GEMINI_MODEL` | Server configuration; verify actual availability and quota |
| `APP_URL` | Application origin |
| `RATE_LIMIT_SALT` | Server only |

Keep real values in `.env.local` and ensure it is git-ignored. Never commit API keys or real client requests.

### 4. Database setup

The backend owner must apply [the supplied migration](supabase/migrations/202612100001_contract.sql) to a **fresh disposable Supabase project** and test its grants, RLS, tables, RPCs and concurrent behavior. Do not apply it over incompatible v4.1.1 or earlier schemas. Generate database types after successful migration. See the [backend handoff](docs/02-backend-core.md) for details.

### 5. Verify the contract and run

```bash
npm run check:contract
npm run test:contract
node scripts/check-offline.cjs
```

After implementing the application:

```bash
npm run build
npm run dev
```

Open `http://localhost:3000`. Use labelled synthetic fixtures for frontend development, not as silent fallback for live AI failures.

---

## Repository structure

```text
BriefReady/
├── assets/                          # README visual assets
├── docs/
│   ├── 00-shared-contract.md          # HTTP boundary and behavior
│   ├── 01-frontend.md                # Screens and interactions
│   ├── 02-backend-core.md            # Data, API, AI and compiler
│   ├── 03-release-gates.md            # T01–T24 / CT01–CT18
│   └── 04-audit-disposition.md        # Risk audit resolutions
├── src/lib/
│   ├── contracts/
│   │   ├── protocol.ts
│   │   ├── schemas.ts
│   │   ├── invariants.ts
│   │   ├── templates.ts
│   │   ├── reference-compiler.ts
│   │   └── compiler-port.ts
│   └── api-client/index.ts
├── supabase/migrations/
│   └── 202612100001_contract.sql
├── tests/
│   ├── bloom-salon.json
│   └── contracts.test.ts
├── scripts/
├── .env.example
├── package.contract.json
├── tsconfig.contract.json
├── VERIFICATION.md
└── README.md
```

The actual app routes, components, Auth wiring and server services are team deliverables to be added during development.

## Developer handoff

| Start here | Audience |
| :--- | :--- |
| [00 · Shared integration contract](docs/00-shared-contract.md) | **Everyone** — mandatory |
| [01 · Frontend handoff](docs/01-frontend.md) | Sneha + Vinit |
| [02 · Backend, Core and AI handoff](docs/02-backend-core.md) | Aayushman + Prateek + Vinit |
| [03 · Testing, integration and release](docs/03-release-gates.md) | Everyone; Vinit + Aastha coordinate |
| [04 · Audit resolution](docs/04-audit-disposition.md) | Integration and QA |
| [Verification record](VERIFICATION.md) | What actually passed and what remains pending |

Machine-readable schemas and protocol define HTTP; SQL defines persistence; templates, invariants and reference compiler define domain behavior. Markdown defines UI and orchestration. Older PDFs are historical only. Resolve any disagreement through one shared reviewed PR.

---

## Testing and verification

<div align="center">

![Reference checks](https://img.shields.io/badge/REFERENCE_CHECKS-34%2F34-0F766E?style=for-the-badge)
![Static table checks](https://img.shields.io/badge/TABLE_CHECKS-5%2F5-0F766E?style=for-the-badge)
![Live integration](https://img.shields.io/badge/LIVE_INTEGRATION-PENDING-D97706?style=for-the-badge)

</div>

| Check | Preparation baseline |
| :--- | :--- |
| TypeScript syntax/transpilation | 8/8 passed |
| Executable reference and invariant checks | 34/34 passed |
| Static SQL table/column/RLS checks | 5/5 passed |
| Endpoint naming checks | 10/10 passed |
| RPC parameter naming checks | 8/8 passed |
| Full TypeScript typecheck and Zod/Vitest | Pending |
| Live Supabase migration and authorization | Pending |
| Atomic rollback and concurrent requests | Pending |
| Live Gemini, HTTP routes, UI and deployment | Pending |

These are historical results from the supplied v4.1.2 [offline record](verification-offline.txt), not continuously updated CI badges. Syntax checks are not full typechecking; static SQL checks are not database execution.

<details>
<summary><b>Key acceptance scenarios · T01–T24 and CT01–CT18</b></summary>

| Test | Expected behavior |
| :--- | :--- |
| T01–T03 | Short request, vague terms and exact quotations; no invented evidence or ignored negation |
| T04–T07 | Reviewed feature activation; owner routing; preview before acceptance; deactivate obsolete dependent tests |
| T08–T10 | Cross-user denial, token validation, duplicate protection and stale-response rejection at acceptance |
| T11–T12 | Model failure preserves source; editable draft remains available even Failed |
| T13–T16 | Job isolation, preserved unaffected decisions, exact UTF-16 highlights and injection isolation |
| T17–T20 | Input bounds, keyboard accessibility, independent cosmetic revisions and stale material changes |
| T21–T24 | Stable requirement-aware test IDs, atomic concurrency, direct access denial and open-ended scope flags |

Run the full product acceptance suite and the 18 contract gates in [03-release-gates.md](docs/03-release-gates.md). Record actual evidence, commit hash and outcome. A feature is verified only after the relevant acceptance tests pass on the running app.

</details>

<details>
<summary><b>Benchmark methodology</b></summary>

Compare BriefReady and an equivalently instructed one-shot LLM on 12 synthetic or anonymized requests. Freeze gold labels and scoring criteria in advance. Where practical, score outputs blindly and reconcile with a second reviewer. Report absolute counts of unsupported commitments, correct and incorrect quotations, missed material blockers, useful questions and preparation time. Report failures for both systems. No performance results are claimed; a small internal benchmark cannot establish general superiority.

</details>

---

## Build status

| Round 2 capability | Priority | Status at handoff |
| :--- | :---: | :--- |
| Authentication and persistent jobs | P0 | Implementation pending |
| Gemini extraction and source review | P0 | Implementation pending |
| Generic, boundary, booking and payments | P0 | Reference rules supplied; integration pending |
| Assumption Firewall and verdict | P0 | Reference rules supplied; integration pending |
| Questionnaire and Decision Impact Preview | P0 | Contracts/fixtures supplied; live loop pending |
| Recompilation, activity tracker, draft and copy | P0 | Contract supplied; integration pending |
| Readiness counts, WhatsApp copy, evidence record | P1 | Only after P0 stable |
| Deadline warning, E-commerce/CMS, reminders, templates | P1 | Only after P0 stable |

### Development checkpoints

```mermaid
flowchart LR
    A["H0–6<br/>Foundation"] --> B["H6–18<br/>AI + public link"]
    B --> C["H18–36<br/>Compiler + integration"]
    C --> D["H36–48<br/>Finish P0"]
    D --> E["H48–60<br/>QA + security"]
    E --> F["H60–72<br/>Release + demo"]
    classDef normal fill:#DDF3F0,stroke:#0F766E,color:#153B3B
    classDef gate fill:#FFF1D6,stroke:#D97706,color:#713F12
    class A,B,E,F normal
    class C,D gate
```

| Checkpoint | Binding action |
| :--- | :--- |
| H18 | If AI integration fails, preserve sources and allow manual source-backed proposals; label synthetic fixtures |
| H36 | If questionnaire loop is unstable, preserve standalone compiler and manual clarification; revise Round 3 commitments |
| H48 | Strict feature freeze; prioritize stability and required outputs |
| H60 | Release candidate, security and regression results |

A fallback is never marketed as a completed integration. Do not remove evidence checks or safe authorization to meet a deadline.

---

## Roadmap

| Phase | Focus |
| :--- | :--- |
| Round 1 · Plan | Product discovery, problem understanding, architecture and proposal |
| Round 2 · Build | Scope Compiler, evidence-backed brief and client feedback loop |
| Round 3 · Planned upgrades | OCR import, adaptive clarification and scope-version intelligence |

<table>
<tr>
<td width="33%" valign="top"><h3>01 · Conversation Scanner</h3><p>Screenshot OCR → editable transcript → speaker review → attributable evidence.</p></td>
<td width="33%" valign="top"><h3>02 · Adaptive Clarification</h3><p>Multiple questionnaire rounds, changed decisions and stale-safe follow-up questions.</p></td>
<td width="33%" valign="top"><h3>03 · Scope Version Intelligence</h3><p>Baseline snapshots, scope diff and affected decisions. Detect potential scope expansion by identity.</p></td>
</tr>
</table>

Round 3 stretch candidates: client acknowledgement links, scope-creep warnings, change-order drafts and safe proposal skeletons; only after promised upgrades are stable and approved. Post-event: intake forms, email/Notion integrations, historical project intelligence, collaboration and agency workflows.

**Deliberately outside Round 2:** autonomous agents, payment processing, PDF export, price/market/timeline estimation, Realtime, legal sign-off and arbitrary health scores. Evidence records and acknowledgements are decision trails, not legal proof.

---

## Team Byte Benders

<div align="center">

**Institute of Technical Education and Research (ITER), Bhubaneswar**

</div>

| Member | Role | Primary ownership |
| :--- | :--- | :--- |
| **Vinit Kumar** | Team Lead & Product Architect | Frontend direction and development, architecture, Gemini integration, backend assistance, integration and QA |
| **Prateek Panigrahi** | Core & Logic Systems Developer | Requirement tests, evidence, firewall, verdict and dependency logic |
| **Aastha Dewangan** | Product Researcher | User pain points, question wording, fixtures, benchmark, QA and demo narrative |
| **Sneha Das** | Frontend Developer | Dashboard, workspace, highlighting, brief editor, client form |
| **Aayushman Rath** | Backend Developer | Auth, database, API routes, secure transactions and deployment |

## Contributing

Use one repository and reviewed PRs into `main`. Suggested workstreams: `feat/workspace`, `feat/questionnaire`, `feat/backend`, `feat/compiler`, `feat/ai-integration` and `feat/research-qa`. Coordinate ownership before branching. A shared contract change requires one approved PR updating schemas, protocol, migration if applicable, fixtures, tests and documentation. Record the contract-freeze commit hash. Never independently rename fields, routes, tables or option IDs. Never commit credentials or real client conversations.

## Limitations and AI transparency

A matching quotation establishes that text exists, not what someone meant. Human review is required. Passing configured checks does not guarantee complete requirements, commercial feasibility or legal agreement. Questionnaire link holders are not authenticated clients. The MVP has specialized booking/payment coverage and generic checks for other projects; it does not claim deep analysis of every industry.

ChatGPT assisted planning, architecture, documentation and presentation preparation. Claude assisted critical review of the proposal and implementation handoff. Gemini Flash is the planned product AI; actual model ID, availability and quotas must be verified. No custom model training is planned. Update disclosure with significant tools actually used during development. Synthetic demo data must be labelled. No license is asserted until the team selects one and confirms event requirements.

---

<div align="center">

### BriefReady.

**Because “make it modern” is not a requirement.**

*Built by Team Byte Benders for CodeEncoders 2026.*

[Back to top](#briefready)

</div>


## Backend (contract v4.1.2)

**Owners:** Ayusman Rath (platform: auth, guards, adapters, operations, deploy) · Prateek Panigrahi (compiler, analysis, patch commands, AI compile)

**Live:** https://briefready-pied-one.vercel.app

### Stack
Next.js 16 App Router (route handlers) · Supabase (Postgres + Auth + RLS, region Mumbai) · Zod contract v4.1.2 · Google Gemini (`gemini-3.5-flash-lite`) via `@google/genai` · Vercel

### API
Every request must send the header `X-BriefReady-Contract: 4.1.2`. Every response uses the envelope `{ ok, contractVersion, data | error }`.

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/api/jobs` | owner | List my jobs |
| POST | `/api/jobs` | owner | Create a job |
| GET | `/api/jobs/[id]` | owner | Get one job |
| PATCH | `/api/jobs/[id]` | owner | Edit (cosmetic or scope change, with revision check) |
| POST | `/api/jobs/[id]/compile` | owner | AI compile of the client request (limit: 5 per owner) |
| POST | `/api/jobs/[id]/questions` | owner | Publish a client question link |
| POST | `/api/jobs/[id]/revoke` | owner | Revoke the active link |
| POST | `/api/jobs/[id]/review` | owner | Accept / reopen / dismiss a client response |
| GET | `/api/q/[token]` | public | Client opens the question form |
| POST | `/api/q/[token]` | public | Client submits answers (one submit per link) |

### Security
- Owner routes need a Supabase session; other users' jobs always return 404.
- Non-GET requests are checked for same Origin and JSON content type; body limit 64 KB; source text limit 10,000 characters.
- Public links: 32-byte random tokens, only the SHA-256 hash is stored; rate limits per IP and per token (fail closed).
- RLS blocks direct REST/RPC access with the public key; the service-role key is used only on the server.
- AI output is validated with Zod; the AI only proposes, code decides.
- Checked: no server secret appears in the built browser files (`.next/static`).

### Environment variables
Create `.env.local` (never commit it):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
APP_URL=http://localhost:3000
RATE_LIMIT_SALT=
```

### Run and test
```
npm ci
npm run dev
npm run typecheck
npm run test:contract
node --env-file=.env.local scripts/smoke-backend.mjs <emailA> <passA> <emailB> <passB>
node --env-file=.env.local scripts/backend-gates.mjs <emailA> <passA> <emailB> <passB>
```

### Evidence
- `docs/evidence-backend-smoke.txt`, `docs/evidence-backend-gates.txt`: local, after merging PR #7 (smoke all PASS, gates 40/40)
- `docs/evidence-live-smoke.txt`, `docs/evidence-live-gates.txt`: live on Vercel (smoke all PASS, gates 40/40)
- Contract tests: 60/60 (6 files)