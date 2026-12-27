# PnL Lens — Master Index

Start here. Every source file starts with a 3-line header (`@file`, `@area`, `@what`); the table at the bottom is generated from those headers.

## 1. Read in this order

| # | Document | What you get |
|---|---|---|
| 1 | `docs/INDEX.md` (this file) | Map of the code and where to change things |
| 2 | `docs/ARCHITECTURE.md` | How the pieces fit, request flows, security model |
| 3 | `docs/BACKEND_V2_PLAN.md` | The approved backend-v2 plan, decisions and the result of every phase |
| 4 | `docs/ENVIRONMENT.md` | Every environment variable |
| 5 | `docs/TESTING.md` | How to run every test suite |
| 6 | `docs/INFRA.md` | Docker Compose stacks: services, networks, least privilege, secrets, commands |
| 7 | `docs/API.md` | The API (`/api/v1`): conventions, every endpoint, upload fields, code map |
| 8 | `docs/WORKER.md` | The worker: one job step by step, failure rules, schedules, settings |
| 9 | `docs/DEPLOYMENT_VM.md` | Production: DigitalOcean Droplet + Spaces + Cloudflare, step by step |
| 10 | `docs/RUNBOOK.md` | Operating production: deploy, roll back, backups, restore, rotate secrets and keys, faults |
| 11 | `docs/GO_LIVE_CHECKLIST.md` | What is left before launch (owner tasks, dated items, legal) |
| 11b | `docs/LAUNCH_DAY.md` | Launch day step by step (DigitalOcean + Cloudflare), with login and payments "coming soon" and the interest count |
| 12 | `docs/PRIVACY_NOTES.md` | What is stored, where, for how long, who can read it (basis for the privacy policy) |
| 13 | `docs/PAYMENTS_RAZORPAY.md` | Payment modes and the Razorpay integration |
| 14 | `docs/LOAD_TEST.md` · `docs/RESTORE_DRILL.md` | Load-test results and the backup/restore rehearsal |
| 14b | `docs/DESIGN.md` | The visual system: colour tokens, type scale, spacing, motion and component rules |
| 15 | `docs/legal/` | **Drafts, not in force:** Privacy Policy and Terms of Service, with LAWYER CHECK / BUILD CHECK markers |
| 16 | `docs/HANDOFF_HISTORY.md` | Change log and decisions from before backend-v2 |

## 2. Folder map

npm workspaces monorepo (backend-v2). Run every command from the repo root.

| Folder | Contains |
|---|---|
| `apps/web/` | Next.js website. **No database access and no API routes**: pages call the API (`lib/api-client.ts` on the server with the visitor's cookie, `lib/api-browser.ts` in the browser) |
| `apps/web/app/` | Pages: landing, pricing, login/signup, dashboard, upload (workspace), report, admin; global CSS and fonts |
| `apps/web/components/` | React components: landing, workspace (upload, loader, file tabs, history, plan card, your data), admin console, auth, payments |
| `apps/web/lib/report-ui/` | Report renderer + "analysing" loader (shared by website and offline tool) |
| `apps/web/offline/` | Builders for the single-file offline HTML (sites, tool, admin demo) |
| `apps/api/` | Fastify API (`/api/v1`): sign-in, uploads, reports, plans, payments, admin, privacy. See `docs/API.md` and `apps/api/openapi.json` |
| `apps/worker/` | Job worker (BullMQ): decrypt, engine in an isolated child process, store; data exports; nightly purge and storage sweep. See `docs/WORKER.md` |
| `packages/engine/` | The analysis engine, **moved unchanged** (`src/`), its Node runner (`src/node.ts`), tests, fixtures and **golden parity files** (`test/golden/`) |
| `packages/db/` | SQL migrations (run in order), typed queries (Kysely), migrate / role-setup / purge / key-rotation / demo-data scripts, DB tests |
| `packages/shared/` | Plans and prices, limits, auth (codes, Google, sessions, safe redirects), payments, RBAC rules, telemetry, mail, consent text, file encryption, job names |
| `infra/` | Compose files (`compose.dev.yml`, `compose.prod.yml`, overlays for tests/e2e/load), Dockerfiles, Caddy (dev + prod), Garage, server scripts (`scripts/`: provision, deploy, backup, restore, healthcheck), audit allow-list and gitleaks config (`security/`) |
| `.github/workflows/` | `ci.yml` (every push) and `deploy.yml` (`v*` tag → GHCR → server) |
| `tests/` | `stack/` (running Docker stack), `e2e-web/` (Playwright), `load/` (k6), `visual/` (screenshot comparison) |
| `scripts/` | Index generator |
| `docs/` | All documentation |

## 3. Where do I change…?

| I want to… | Edit |
|---|---|
| Prices, plans, reports per plan, statements per report | `packages/shared/src/pricing.ts` (and `apps/web/offline/app_offline.js` → `PLANS` for the offline tool) |
| Turn payments on | `.env`: `PAYMENTS_MODE=razorpay` + `RAZORPAY_*` (`docs/PAYMENTS_RAZORPAY.md`) |
| Landing page text (India / Global) | `apps/web/components/landing/Landing.tsx`, sample dashboard `apps/web/components/landing/Showcase.tsx` |
| Landing look | `apps/web/app/landing.css` |
| Report tabs, hover cards, Progress tab | `apps/web/lib/report-ui/render.js`, styles in `apps/web/app/report.css` |
| Workspace (upload, "+", file tabs, history) | `apps/web/components/workspace/` |
| Insight / leak / rule wording ⚠ engine | `packages/engine/src/engine.js` (search `buildLeaks`, `buildRules`). Any engine edit changes the goldens; see `docs/TESTING.md` |
| Behavioural traits (100) ⚠ engine | `packages/engine/src/behaviour.js` |
| Progress score, goals, badges ⚠ engine | `packages/engine/src/engine.js` → `buildProgress` |
| Broker column names / detection ⚠ engine | `packages/engine/src/engine.js` → `SYN`, `matchHeader`, `inferTable` |
| PDF / Word reading ⚠ engine | `packages/engine/src/extract.js` |
| Upload limits, file types | `packages/shared/src/limits.ts`, `apps/api/src/routes/analyses.ts` (daily/running limits), `apps/api/src/lib/sniff.ts` |
| Sign-in emails | `packages/shared/src/mail.ts` |
| Roles and who sees which admin tab | `packages/shared/src/admin/rbac.ts` |
| Admin metrics | `packages/shared/src/admin/queries.ts` (SQL), `apps/web/components/admin/AdminConsole.tsx` (UI) |
| Security headers / CSP | `infra/caddy/Caddyfile` (dev) and `infra/caddy/Caddyfile.prod` |
| Database tables or rules | A new file in `packages/db/migrations/` (never edit 0001–0007 or any applied migration) |
| Retention periods | `.env` `RETENTION_*`; raw files 30 days in `packages/db/migrations/0013_purge_v2.sql` (new migration to change) |

## 4. Main flows (one line each)

| Flow | Path through the code |
|---|---|
| Analyse statements | workspace → `POST /api/v1/analyses` (consent, sniff, encrypt, Garage, queue) → worker (`pipeline.ts` → `engine-child.ts`) → one-transaction store → `GET /analyses/:id` → `POST /reports` (`create_report_from_analysis()`) |
| Add / remove a statement | "+" → upload with `reportId` → `POST /reports/:id/files` (file-set lock) · × → `POST /reports/:id/files/remove` |
| View a report | `/report/[id]` → `GET /api/v1/reports/:id` → `lib/report-ui/render.js` |
| Sign in | `/login` → `/api/v1/auth/otp/*` or `/api/v1/auth/google/*` → `lens_session` cookie (`packages/shared/src/auth/session.ts`) |
| Buy a plan | `/pricing` → `BuyButton` → `/api/v1/payments/order` → Razorpay Checkout → **webhook** `/api/v1/payments/webhook` → `grant_plan()` |
| Admin | `/admin` → `AdminConsole` → `/api/v1/admin/*` (role checked in the API and the DB) |
| Your data | dashboard → `/api/v1/me/consents`, `/me/export` (worker builds an encrypted ZIP), `/me/delete` |
| Nightly clean-up | worker schedule 02:00 IST → `purge_raw_files`, `purge_drafts`, `purge_otp_codes`, `purge_logs`; storage sweep every 15 minutes |
| Deploy | tag `v*` → `deploy.yml` → GHCR → `infra/scripts/deploy.sh` (migrate, start, ready check, rollback) |

## 5. Every file

<!-- FILES:START -->
_Generated from file headers by `npm run docs:index` — 441 files._

### Pages

| File | What it does |
|---|---|
| `apps/web/app/(app)/market/page.tsx` | Live Market sheets (Nifty, Bank Nifty, Market; India): access decided by the API (sign-in, plan, region, flag); upgrade card without a plan, not found otherwise. |
| `apps/web/app/desk/page.tsx` | Desk (spec v1.0): date and session line, your watch-outs and trade plan with Trade Check (an active plan; watch-outs also need a report), today's scheduled events and overnight headlines (signed in), and the charges / breakeven / position-size calculator; public (visitors see the calculator), signed-in traders get their saved risk and slippage. |
| `apps/web/app/layout.tsx` | Root layout: fonts (Manrope + ₹ glyph), html lang (en-IN / en by site), header with logo and reports left (from the API), browser error reporter. |
| `apps/web/app/not-found.tsx` | 404 page. |
| `apps/web/components/desk/DeskCalculator.tsx` | Desk header (date · session · IST time), watch-outs, the trade plan and today's cards (signed in) and the calculator card: segment tabs, exchange, typed prices, the charges table, breakeven and net (charges only and with slippage), position size from the risk per trade. |
| `apps/web/components/desk/DeskPlan.tsx` | Desk "Trade plan for the day" (Trade Check phases 2–3, form + table since 30 Nov): "No trade plan added for today." until there is one; the day bar (today's loss limit pre-filled with the sum of stop-losses to confirm, risk per trade, planned risk); your rules and suggestions; the add-a-trade form with a live check; today's plan as a table; trades not in the plan; the checklist; the "Plan vs actual" card. |
| `apps/web/components/desk/DeskToday.tsx` | Desk cards for signed-in traders: Scheduled events (time, title, HIGH/MED/EXPIRY tag, the day's timeline with a now marker) and Overnight headlines (news only, the source named (PIB, Government of India), links open in a new tab, "unavailable · last updated" when the feed is down); refreshed every 60 s. |
| `apps/web/components/desk/DeskWatchouts.tsx` | Desk "Your watch-outs" card (owner decision, 30 Nov): from the trader's latest report, its strongest behavioural traits, the costliest cluster pattern and a strength, in the report's own words, with a link to the report; and the plan / upload states. |
| `apps/web/components/desk/plan/Chips.tsx` | Trade Check chips (✕ your rules and limits, ! / ✓ your history, i information) as a list, and the compact icon-and-count summary used in the plan table. |
| `apps/web/components/desk/plan/DayLimit.tsx` | The trade plan's day bar (owner request, 30 Nov): today's daily loss limit, pre-filled with the sum of the planned trades' losses at their stop-losses for the trader to confirm (or typed, or their usual limit); their risk per trade; and a meter of the planned loss at SL against the day's limit. |
| `apps/web/components/desk/plan/model.ts` | The Desk trade plan's data (GET /desk/context), the form's values and how they map to the shared validator, and small helpers (money, tone, the line as checkDay() needs it, quantity, risk/reward). |
| `apps/web/components/desk/plan/PlanForm.tsx` | The Desk's add-a-trade form (owner request, 30 Nov): instrument (searchable list of indices and the instruments you traded, or any symbol), type, strike, buy/sell, entry, stop-loss, target, quantity (the lot size shown; no expiry or lots boxes since 3 Dec: the nearest open expiry is used and shown), time and a note; inline field checks; a live preview (risk at SL, reward, R:R and the Trade Check chips). Also used, shorter, to log a trade that was not in the plan. |
| `apps/web/components/desk/plan/PlanTable.tsx` | Today's plan as a table (owner request, 30 Nov): instrument, side, entry, SL, target, qty, risk at SL, R:R, checks (✕ / ! / ✓ counts; the row opens to show them), status (planned, taken with the result, not taken, from your tradebook) and a ⋯ menu (Edit, Mark taken, Mark not taken, Keep anyway with a reason, Remove); "No trade plan added for today." when empty; removed rows tucked away. |
| `apps/web/components/desk/plan/PlanVsActual.tsx` | The Desk's "Plan vs actual" card: today's tiles (planned, taken, not in the plan, P&L on and off the plan, rules kept) and the last 30 days in one line. |
| `apps/web/components/market/MarketShell.tsx` | The Market page frame: Nifty / Bank Nifty / Market tabs, the data service status (login, instrument list, session, daily jobs) refreshed every 30 s, and the disclaimer; the live sheets fill these tabs in later phases. |
| `apps/web/components/nav/NavLinks.tsx` | Header navigation links (active-state aware). |
| `apps/web/lib/on-hold.ts` | Features on hold for this release (owner): hidden in the website, code, API and data kept. Edge, Rewind, Journal (3 Dec 2026: too complex for now); the live Market page and the report's Market context (3 Dec 2026: next release, pending the market-data redistribution licence). Remove an id to bring it back. |

### Landing

| File | What it does |
|---|---|
| `apps/web/app/page.tsx` | Home page route. Picks India or Global site from the visitor country (?region= overrides) and renders <Landing>. |
| `apps/web/components/landing/BlogPreview.tsx` | REQ-7 landing section 9 "Read your trades better": the latest 3 published posts for the site; renders nothing when there are none. |
| `apps/web/components/landing/Instagram.tsx` | REQ-6 Instagram section: 3 posts/reels and a follow card in one row that slides sideways on scroll (landing.js). Self-hosted media only, no Meta resources. |
| `apps/web/components/landing/Landing.tsx` | Landing page markup for India and Global sites: hero, steps, sample dashboard, benefits, plans, Instagram, privacy, brokers, blog preview, FAQ (pricing early for mobile, REQ-4). |
| `apps/web/components/landing/Showcase.tsx` | Animated 5-tab sample dashboard on the landing page (illustrative numbers, ₹ or $ by region). |
| `apps/web/components/landing/Social.tsx` | X and Instagram icon buttons (REQ-5) for the landing header and footer; links come from the per-site config. |
| `packages/shared/src/site.ts` | Per-site settings (India / Global): social profile links and the Instagram section cards. One place to point a site at its own accounts. |

### Brand

| File | What it does |
|---|---|
| `apps/web/components/brand/Logo.tsx` | Logo mark (three rising bars + growth arrow) and wordmark. Same artwork as app/icon.svg. |

### Auth

| File | What it does |
|---|---|
| `apps/api/src/lib/signin-gate.ts` | Launch gate (SIGNIN_MODE=invite): only SIGNIN_ALLOWLIST emails and existing owner/admin accounts may sign in; everyone else sees "Login coming soon". |
| `apps/api/src/routes/auth.ts` | Sign-in: email + password (a one-time code proves the email first and resets a forgotten password), email code request/verify, Google start/callback, logout. |
| `apps/api/src/routes/me.ts` | GET /me (ported), GET /plans, consents (GET/POST /me/consents), POST /me/export, POST /me/delete and DELETE /me. |
| `apps/web/app/(app)/layout.tsx` | Signed-in area (dashboard, upload, report): an email account without a password is sent to set one first. |
| `apps/web/app/(auth)/login/page.tsx` | Sign-in page: one card (Continue with Google · OR · Continue with email → password, or a code for a new email → set a password). One account per email. While sign-in is invite-only (launch): "Login coming soon" + I'm interested, with an invite link to the form. |
| `apps/web/app/(auth)/signup/page.tsx` | Redirects /signup to /login (one page for new and returning users). |
| `apps/web/components/auth/LoginForm.tsx` | Sign-in card steps: email (Continue with Google · OR · Continue with email) → password, or a one-time code for a new email → set a password; Forgot password → code → new password. |
| `apps/web/components/auth/LogoutButton.tsx` | Log-out button. |
| `apps/web/lib/auth/session.ts` | The signed-in user for server components, asked from the API (GET /api/v1/me with the visitor's cookie). |
| `packages/shared/src/auth/google.ts` | Google OpenID Connect flow (PKCE, state, nonce, ID-token verification). |
| `packages/shared/src/auth/next.ts` | safeNext(): the only way a "next" URL after sign-in is accepted — a path on this site, never another host. |
| `packages/shared/src/auth/origin.ts` | Public origin for redirects behind the load balancer (APP_URL). |
| `packages/shared/src/auth/otp.ts` | Email one-time codes: generation, hashing (HMAC), checks, email normalisation. |
| `packages/shared/src/auth/password.ts` | Password hashing (scrypt, Node built-in), checking in constant time, and the "is this password acceptable" rule. |
| `packages/shared/src/auth/pg-auth-store.ts` | Auth store on PostgreSQL (users, OTP codes, audit log); the connection is passed in (web pool or API pool). |
| `packages/shared/src/auth/session.ts` | Session token (signed JWT in the lens_session cookie): create, verify, cookie options, dev bypass. Used by apps/web and apps/api. |
| `packages/shared/src/auth/types.ts` | Auth store interface and user/OTP types. |

### Reports

| File | What it does |
|---|---|
| `apps/api/src/lib/digest.ts` | Weekly summary email (opt-in): from Monday 09:00 IST, once a week per user with a live report: focus rules from the latest 30-day plan, journal progress, check-up countdown. Claim first, then send. Unsubscribe tokens. |
| `apps/api/src/lib/market-sync.ts` | Automatic market data (India): daily closes of NIFTY 50, NIFTY BANK and India VIX from Upstox's public history API, NSE as fallback; retries, gap filling from the last stored day, a status row per symbol and a stale-data alarm in the admin Errors tab. |
| `apps/api/src/lib/plan-pdf.ts` | Renders a 30-day plan (packages/shared/src/plan) as the 2-page A4 PDF of the owner's sample: Do/Don't cards, scorecard, weekly check-in, check-up box with links. |
| `apps/api/src/lib/reminders.ts` | Sends due 30-day plan check-up reminders (from 09:00 IST, once each): claim first, then email. Runs on a timer in the api process. |
| `apps/api/src/routes/analyses.ts` | POST /analyses (alias /uploads): consent, type sniffing, size/plan/D11 limits, encrypt, store, queue. GET /analyses/:id and /reports/:id/status. |
| `apps/api/src/routes/benchmarks.ts` | How a report compares with traders like the user: its segment and, per metric, the share of that group (or of all traders) it does better than; only groups of 50+ consenting traders are used. |
| `apps/api/src/routes/digest.ts` | Weekly summary email settings: read and switch my opt-in; stop it from the link in an email (no sign-in, HMAC token). |
| `apps/api/src/routes/journal.ts` | Trade journal API: list my notes, save a note on a trade (setup, tags, emotion, note; empty = removed), delete one. Private to the user. |
| `apps/api/src/routes/market.ts` | Market context for one of my reports (India only): the index over the period, results by India VIX level and by the index's move that day; not available for other markets. |
| `apps/api/src/routes/plan.ts` | 30-day plan: the report owner's PDF download (the one download a report has), the check-up calendar file, and check-up email reminders. |
| `apps/api/src/routes/reports.ts` | Reports: list (MON-YY history), save an analysis (spends one report from a valid plan), "+" add files (file-set lock), get, rename, delete. |
| `apps/web/app/(app)/dashboard/page.tsx` | Signed-in dashboard: plan card, reports (search, sort, rename), link to the lifetime view (2+ reports); your data (research opt-in, export, delete account). |
| `apps/web/app/(app)/lifetime/page.tsx` | "All my trading": the lifetime view across every live report (merged per currency, duplicates counted once), with the Edge and Rewind analysis on all trades. |
| `apps/web/app/(app)/reminders/new/page.tsx` | "Remind me on <date>" from the 30-day plan PDF: confirms and turns on one check-up email (signs in first if needed). |
| `apps/web/app/(app)/report/[id]/page.tsx` | One report in the workspace: file tabs, All files, +, ×, the five dashboard tabs; a "deleted" page once removed. |
| `apps/web/app/(app)/upload/page.tsx` | New report: the workspace upload view (consent, files, loader; the API and worker read the files). |
| `apps/web/app/unsubscribe/page.tsx` | "Stop these emails" from the weekly summary: one button (no sign-in); a POST so email link scanners cannot unsubscribe anyone. |
| `apps/web/components/workspace/CapitalPanel.tsx` | Optional "capital used" for a report (Edge tab): add, change or remove it; shows return, a year at this pace, average and largest loss, worst day, drawdown and the 1% / 2% loss counts as % of that capital. |
| `apps/web/components/workspace/ComparePanel.tsx` | "How you compare" (Edge tab): where this report sits among traders like the user (same market and main instrument), per metric; shown only from groups of 50+ consenting traders, otherwise how many there are so far. |
| `apps/web/components/workspace/DataRights.tsx` | "Your data" panel: password (set or change), 30-day plan check-up reminder (cancel), weekly summary email (opt-in), research opt-in (off by default, change anytime), export my data (ZIP, kept 7 days), delete my account. |
| `apps/web/components/workspace/Edge.tsx` | "Edge" tab: skill or luck (verdict, 90% range, trades needed); the next 100 trades (fan chart, drawdowns, give-back chances); consistency and risk by day; R-multiples; when you trade (weekday × hour heatmap, options by days to expiry). |
| `apps/web/components/workspace/History.tsx` | Report history (report page sidebar) grouped by month (MON-YY) with Progress score and an always-visible rename (PATCH /api/v1/reports/:id); RenameRow is shared with the dashboard list. |
| `apps/web/components/workspace/Journal.tsx` | "Journal" tab: write a setup, tags, emotion and a note on each trade (biggest first); see what the journal shows: results by setup, tag and emotion, best and worst. Notes follow the trade into every report. |
| `apps/web/components/workspace/JourneyBar.tsx` | REQ-2 journey bar above the workspace and dashboard: 5 steps (done / locked with the unlocking plan), score line, next action; one line on phones. |
| `apps/web/components/workspace/Lifetime.tsx` | Lifetime view UI: all reports merged (per currency, duplicates once): totals, P&L curve, months, what each report added; then Edge, Rewind and the Journal on every trade. |
| `apps/web/components/workspace/MarketPanel.tsx` | "Market context" (India reports only; under Overview while Edge is on hold, owner 3 Dec 2026): NIFTY over the report's period vs your return, and your results by India VIX level and by the index's move on the day you entered. Hidden when not available. |
| `apps/web/components/workspace/model.ts` | Workspace data types (from the API) and the offline tool's wording, labels and plan rules, kept word for word. |
| `apps/web/components/workspace/PlanButton.tsx` | "30-day plan" button at the top right of a report: downloads the server-built PDF of 5 Do and 5 Don't rules (the one download a report has). |
| `apps/web/components/workspace/PlanCard.tsx` | Plan card (sidebar) and plan strip (upload view): "Snapshot · 2 of 5 reports used · use by 19-Jan-27", statements per report (credits spec wording). |
| `apps/web/components/workspace/ReminderConfirm.tsx` | Confirms a check-up reminder: "Remind me on 20 Nov 2026?" → Turn on reminder → "Done. We'll email you on 20 Nov." |
| `apps/web/components/workspace/ReportList.tsx` | Dashboard report list: search (name, files, month, market, dates), sort (newest, oldest, name), clear cards with trades and net P&L, always-visible Rename. |
| `apps/web/components/workspace/Rewind.tsx` | "Rewind" tab: replay this report's own trades with rules the user picks (stop, days, hours, trades a day, stop after losses, no re-entry, skip names, cap size); live new P&L, curve and what each rule did. |
| `apps/web/components/workspace/share-draw.ts` | Draws the "My Trading Discipline" share card on a canvas (card 1080×1728 or story 1080×1920) from shareCard()'s data; all text, colours and geometry come from packages/shared/src/insights/share.ts. No React, so tests can draw it on a plain page. |
| `apps/web/components/workspace/ShareCard.tsx` | "Share progress": the "My Trading Discipline" card (habits and plan discipline only: no results, returns, money, names or securities; disclaimer always on) drawn on a canvas in the browser, as a 1080×1728 card or a 1080×1920 story; pick the hero and tiles, show or hide the founding badge, download or share. |
| `apps/web/components/workspace/UnsubscribeButton.tsx` | The button on /unsubscribe that stops the weekly summary email (POST with the link's token). |
| `apps/web/components/workspace/Workspace.tsx` | The report workspace (ported from the offline tool, now on the API): upload with consent, loader, file tabs + All files, "+" and ×, plan card, MON-YY history. |
| `apps/web/lib/workspace-data.ts` | Server-side loaders for the workspace pages: my plans and my report history from the API, in the shapes the workspace uses. |
| `packages/db/src/queries/journal.ts` | Trade journal (0027): read the user's notes, save one (an empty note is deleted), delete one. |
| `packages/db/src/queries/plan-snapshots.ts` | 30-day plan snapshots (0026): saved when the plan PDF is downloaded; the newest one made before a report is what that report's check-up scores. |
| `packages/db/src/queries/reminders.ts` | 30-day plan check-up reminders: set (replaces the active one), read, cancel (app); due list and claim-before-send (api sender, via 0024 functions). |
| `packages/shared/src/insights/benchmarks.ts` | Peer benchmarks (Release C): a report's segment ("India · Index options"), its comparable metrics from its trades, the quantiles of a group of traders, and where one value sits among them ("better than 72%"). |
| `packages/shared/src/insights/capital.ts` | Results as % of the capital the user says they used (analysis roadmap B1): return, a year at this pace, average trade, average loss and largest loss, worst day and worst drawdown, and how often a single trade lost more than 1% or 2% of capital. |
| `packages/shared/src/insights/deep.ts` | Deep dive on a report's own trades: consistency and risk by day (green days, Sharpe/Sortino-style ratios, drawdown length and recovery, R-multiples, how concentrated the profit is) and timing (weekday × hour heatmap, options by days to expiry). |
| `packages/shared/src/insights/edge.ts` | Edge verdict (is the average trade really positive, or could it be luck?) and outcome projection (the next 100 trades if the past ones repeat in random order: range, drawdowns, chance of giving profits back). |
| `packages/shared/src/insights/journal.ts` | What the trade journal shows: results by setup, tag and emotion on the trades the user has journaled, how many are journaled, and plain-words highlights. |
| `packages/shared/src/insights/lifetime.ts` | Lifetime view: merges the closed trades of all a user's live reports (per currency), counting a trade that appears in several reports (the same statement uploaded twice, overlapping periods) once; summary, months and each report's share. |
| `packages/shared/src/insights/market.ts` | Market context (India only): the index over the report's period, results by India VIX level on the entry day, and results on days the index fell, held or rose; from the report's own trades and daily closes. |
| `packages/shared/src/insights/share-qr.ts` | The share card's QR code, made once: the modules (1 = dark) for SHARE_URL, error correction M, version 4 (33 × 33). No user data in the URL, so no QR library ships to the browser. |
| `packages/shared/src/insights/share.ts` | The "My Trading Discipline" share card (docs/SHARE_CARD.md): habit and discipline tiles only (no results, returns, money, names or securities), the deterministic slot filling, the founding badge text, the disclaimer and every layout, colour and text style the browser draws with. |
| `packages/shared/src/insights/simulate.ts` | Rewind: replays a report's own closed trades under rules the user picks (stop at −X%, skip weekdays or hours, max trades a day, stop after N losses, no re-entry after a loss, skip names, cap size) and returns the new P&L, curve and what each rule changed. |
| `packages/shared/src/journey.ts` | REQ-2 "trading journey": which of the 5 steps are done or locked, the score line and the next action, from real plans and saved reports only. |
| `packages/shared/src/plan/build.ts` | 30-day plan from a stored report: 5 Do and 5 Don't rules (each with Why and Now → Target), a scorecard, a weekly check-in and the check-up date. Habits only, no buy/sell advice. |
| `packages/shared/src/plan/score.ts` | 30-day plan check-up: scores each measurable rule of an earlier plan against a newer report (Met / Missed / not measurable), on the trades since the plan when there are enough. |

### Engine

| File | What it does |
|---|---|
| `packages/engine/src/behaviour.js` | 100 behavioural traits (data-triggered) and per-tile "now vs ideal" hover text. |
| `packages/engine/src/engine.js` | Analysis engine: column detection (incl. automatic inference), trade rebuilding, clusters, leaks, rules, progress. Runs in the browser. |
| `packages/engine/src/extract.js` | Reads PDF (pdf.js), Word .docx/.doc and RTF into table rows for the engine. |
| `packages/engine/src/index.ts` | Typed entry points: run analysis, serialise the versioned report JSON. |
| `packages/engine/src/node.ts` | Node runner: reads files exactly like the browser worker did (fileToRawSheets per file), then analyzeRaw. |
| `packages/engine/src/types.ts` | TypeScript types for raw sheets and the report JSON (version 1). |

### Report UI

| File | What it does |
|---|---|
| `apps/web/lib/report-ui/loader.js` | "Analysing…" overlay shown while a report is built. |
| `apps/web/lib/report-ui/render.js` | Report renderer shared by website and offline tool: Overview, Progress (with the website's 30-day check-up and Desk plan vs actual), Insights, Clusters, Positions + hover cards. |

### Payments

| File | What it does |
|---|---|
| `apps/api/src/routes/payments.ts` | Payments ported from apps/web/app/api/payments/*: config, order, verify, and the Razorpay webhook (the ONLY place a plan is granted). |
| `apps/web/app/pricing/page.tsx` | Pricing page: 4 plans priced by country, each with a BuyButton; ?plan= highlights the plan a journey step needs (REQ-2). |
| `apps/web/components/payments/BuyButton.tsx` | Buy button for both payment modes: opening soon / Razorpay Checkout (link mode removed, plan D5). |
| `packages/shared/src/payments/config.ts` | PAYMENTS_MODE for backend v2 (off \| razorpay; link mode removed, plan D5) and the Razorpay keys. |
| `packages/shared/src/payments/razorpay.ts` | Razorpay Orders API, Checkout signature and webhook signature verification (no SDK). |
| `packages/shared/src/pricing.ts` | Plans and prices (single source of truth): reports, statements per report, validity, ₹/$ by country. |

### Admin

| File | What it does |
|---|---|
| `apps/api/src/routes/admin.ts` | Admin console API ported from apps/web/app/api/admin/* (role read from the DB each request, every read audited) plus the owner-only manual plan grant (D5). |
| `apps/api/src/routes/research.ts` | Research datasets (owner only): list, "Build now", download (decrypted from the exports bucket, every download audited), and find who a subject or report code belongs to (reason required, audited). |
| `apps/api/src/routes/telemetry.ts` | POST /events (allow-listed product events; two landing events also from visitors) and POST /errors (browser errors); always 204. |
| `apps/api/src/routes/users-admin.ts` | Admin user management: user list with research status, "Request reports" email (owner), restrict / unrestrict (owner, admin), delete (owner); the public one-click consent link. |
| `apps/web/app/admin/blog/preview/[id]/page.tsx` | REQ-7 private article preview (any status) for owner/admin: the public article layout with a "Preview" banner; never indexed. |
| `apps/web/app/admin/page.tsx` | Admin console page: staff only (role from the API, read from the database on every request). |
| `apps/web/components/admin/AdminConsole.tsx` | Admin console UI: Users, User management, Finance, Errors, Support, Product, Blog, Research and Desk tabs (shown per role). |
| `apps/web/components/admin/BlogAdmin.tsx` | REQ-7 admin "Blog" tab (owner/admin): post list with views, Markdown editor with live preview, cover upload, SEO panel, publish/schedule/unpublish/archive/delete. |
| `apps/web/components/admin/DeskAdmin.tsx` | Admin "Desk" tab (owner/admin): feed status (headlines, events, generated rows, expiry copy, calendar check) with Run now, add an event by hand, hide or show events for the next 14 days; every change is audited. |
| `apps/web/components/admin/ResearchAdmin.tsx` | Admin "Research" tab (owner only): research datasets built on the 1st and 16th from opted-in users, Build now, download; find who a subject or report code belongs to (reason required, audited). |
| `apps/web/components/admin/UserAdmin.tsx` | Admin "User management" tab: search and filter users, see whose reports are in the research dataset, Request reports (owner), Restrict / Unrestrict (owner, admin), Delete (owner). |
| `apps/web/components/ErrorReporter.tsx` | Sends browser errors to /api/v1/errors (max 5 per page load). |
| `packages/shared/src/admin/queries.ts` | SQL behind each admin tab (DAU/MAU, revenue, errors, tickets, product). |
| `packages/shared/src/admin/rbac.ts` | Roles and permissions (owner, admin, support, finance, analyst): the rules only. The guards live in apps/web and apps/api. |
| `packages/shared/src/admin/telemetry.ts` | Product events and error capture over an injected connection (best-effort; never breaks a request). |

### API

| File | What it does |
|---|---|
| `apps/api/src/app.ts` | Builds the Fastify app (/api/v1): cookies, multipart limits, rate limits, CSRF origin check, zod validation, OpenAPI, every route. |
| `apps/api/src/config.ts` | API configuration from env, checked once at startup (fails fast on missing secrets). |
| `apps/api/src/lib/http.ts` | Response helpers with the same JSON shapes as the old Next routes ({ error, message }), session lookup, request adapters. |
| `apps/api/src/lib/markdown.ts` | REQ-7 blog: Markdown → safe HTML on the server (no raw HTML, no scripts/iframes, safe links), reading time and slugs. |
| `apps/api/src/lib/market-iq.ts` | Market IQ access rule (flag off/owner/paid, staff, India, active plan) and the client for the private data service (x-internal-key, short timeout). |
| `apps/api/src/lib/queue.ts` | Enqueues analysis jobs on BullMQ (Redis) for apps/worker (job id = analysis id, so a repeat is a no-op), data exports, research datasets and Trade Check profile rebuilds. |
| `apps/api/src/lib/sniff.ts` | Upload type check: the real file type from its bytes (the engine's own detectKind) plus a reject list for non-statements. |
| `apps/api/src/lib/storage.ts` | Object storage (S3 API on Garage): encrypted statements (api key write-only), export archives (read-only), blog media (read/write, public via the API). |
| `apps/api/src/main.ts` | API process entry: config, Postgres (lens_app only), Redis, storage, queue, check-up reminder, weekly summary, market data and Desk feed timers; listens on PORT; graceful shutdown. |
| `apps/api/src/routes/blog.ts` | REQ-7 blog API: public posts/feed/media (cacheable) and owner/admin-only writing, publishing, live preview and image upload (WebP via sharp). |
| `apps/api/src/routes/desk.ts` | Desk (spec v1.0): public rates/session config and calculator, today's events and overnight headlines (signed in), the trader's Trade Check profile and watch-outs (plan + report), the trader's desk settings, and owner/admin editing of charge rates, brokerage plans, the market calendar and events, plus running a feed now (audited). |
| `apps/api/src/routes/health.ts` | GET /health (liveness) and GET /ready (Postgres as lens_app, Redis, storage). |
| `apps/api/src/routes/market-iq.ts` | Market IQ live sheets: GET /market-iq/access (may this user see them?), and for users with access /market-iq/status, /sheet/:underlying, /decoder/:underlying and /market, all proxied to the private data service (the only caller). |
| `apps/api/src/routes/trade-check.ts` | Trade Check phases 2–3 (architecture doc §8): GET /desk/context (everything the browser's check() needs, the day's plan lines with outcomes, journal, score and last 30 days, checklist, rules and suggestions), plan lines (add, edit, remove, keep with a reason, taken or not with the result; the API re-runs the same check() and stores it with its version), trades not in the plan, the day's plan-vs-actual score, rules, checklist; all need an active plan (a report is not needed). |

### Worker

| File | What it does |
|---|---|
| `apps/worker/src/actuals.ts` | Trade Check phase 3: after a profile rebuild, the trader's plan lines are matched to their tradebook's trades (instrument, date, side; packages/shared/src/plan/actuals.ts), the result stored per line, and each matched day scored with the tradebook's off-plan trades; matches to trades that are gone are cleared and those days scored again from the journal. |
| `apps/worker/src/benchmarks.ts` | Peer benchmarks, built nightly (02:45 IST) from the research views (consenting traders only): each trader's latest report per segment, the metrics from packages/shared/src/insights/benchmarks.ts, and only quantiles of groups with 50+ traders. |
| `apps/worker/src/config.ts` | Worker configuration from env: lens_worker DB URL, Redis, storage (read + delete), file keys, engine limits. |
| `apps/worker/src/engine-child.ts` | Child process that runs the engine on one job's decrypted files (memory-capped, killed on timeout); returns the report, per-file fingerprints, fills and parse info. |
| `apps/worker/src/engine-runner.ts` | Starts engine-child.js per job with a memory cap and a timeout; a hung or crashing parse fails that file, not the worker (plan D10). |
| `apps/worker/src/engine-version.ts` | engine_version written on every derived row: a hash of the engine's source files and package.json (fixed at build time in the image). |
| `apps/worker/src/export.ts` | "Export my data": builds the user's archive (all data as JSON + original statements still stored), encrypts it, stores it for 7 days; expiry sweep. |
| `apps/worker/src/main.ts` | Worker process: BullMQ consumer for analysis jobs (retries, dead-letter on final failure), data exports and research datasets, Trade Check profile rebuilds and plan-vs-tradebook matching, schedules (nightly purge, storage sweep, research dataset on the 1st and 16th, peer benchmarks and profile catch-up nightly), local health endpoint. |
| `apps/worker/src/maintenance.ts` | Scheduled jobs: nightly purge (raw files after 30 days, unsaved drafts after 24 h, old sign-in codes) and the storage sweep that deletes shredded objects. |
| `apps/worker/src/pipeline.ts` | One analysis job: fetch + decrypt files (logged) → engine in a child process → store payload, trades, fills, metrics, traits, parse runs in one transaction. |
| `apps/worker/src/profile.ts` | Trade Check profile rebuild for one trader (job profile.rebuild): reads the live reports' trades through profile_source_trades(), builds features and the pattern profile (packages/shared), writes a new profile version and switches to it in one transaction; drops older versions; a trader with no live reports has no profile. |
| `apps/worker/src/queue-worker.ts` | BullMQ consumer for analysis jobs: runs the pipeline, retries infrastructure errors, and on the final failure marks the analysis failed (dead letter). |
| `apps/worker/src/research.ts` | Research dataset (every 1st and 16th, or "Build now"): CSVs from the pseudonymised research views (opted-in users only), zipped, encrypted, kept 90 days; report links kept for the owner's lookup; expiry sweep. |
| `apps/worker/src/storage.ts` | Object storage for the worker (S3 API on Garage): read encrypted files, delete shredded ones. In-memory version for tests. |
| `apps/worker/src/zip.ts` | Minimal ZIP writer (deflate, CRC-32 from node:zlib) for the data-export archive; no third-party dependency. |

### Market IQ

| File | What it does |
|---|---|
| `services/market-iq/app/__init__.py` | Package marker for the Market IQ data service. |
| `services/market-iq/app/auth/__init__.py` | Package: Dhan login. |
| `services/market-iq/app/auth/token.py` | Dhan access token from client ID + PIN + TOTP (no browser), stored in SQLite, renewed before expiry and on rejection; --check CLI. |
| `services/market-iq/app/calc/__init__.py` | Package: pure calculation functions (Phase 6). |
| `services/market-iq/app/calc/contrib.py` | Who moved the index (parameters PDF 4.3): points per constituent = index previous close x weight x stock return; Nifty top 5 adders + top 5 draggers + others, Bank Nifty all; the check line against the actual move. |
| `services/market-iq/app/calc/decoder.py` | Strike decoder (parameters PDF 4.8): plain-English lines for one option (delta, theta, gamma, vega, IV vs ATM, OI buildup) and a one-line summary, each printing the rule it used; bands are an editable table; data wording only. |
| `services/market-iq/app/calc/kpis.py` | Sheet 1/2 KPI tiles (parameters PDF 4.1): ATM strike, % change, basis, PCR (OI), max pain, ATM IV, support/resistance; pure functions on a chain. |
| `services/market-iq/app/calc/oiflow.py` | Change in OI (parameters PDF 4.6): CE vs PE totals over ATM +-20, the donut shares and ΔOI PCR, and the OI compass rows (ATM +-8); plus the option buildup tag (4.7) and the sentiment score (4.2) with positioning wording. |
| `services/market-iq/app/calc/scanners.py` | Sheet 3 (parameters PDF 5.1, 5.3-5.6): breadth, 10-minute momentum spike, R-factor, stock futures OI buildup quadrants, movers (gainers, losers, near day high/low). |
| `services/market-iq/app/config.py` | Settings: Dhan secrets and the internal key from the environment (.env), fixed constants (times, URLs), and log redaction of PIN/TOTP/tokens. |
| `services/market-iq/app/dhan/__init__.py` | Package: Dhan data (instruments; later the live feed, option chain, history). |
| `services/market-iq/app/dhan/chain.py` | Option chain poller (Nifty, Bank Nifty; every 3 s, 09:15-15:30) with the latest chain in memory, a full snapshot to SQLite every 60 s for the time bar, expiry lists, and get_chain(live or at a time). |
| `services/market-iq/app/dhan/feed_proto.py` | Dhan live feed v2 wire format: subscription messages (max 100 instruments each) and the little-endian binary packet parser (several packets per frame). |
| `services/market-iq/app/dhan/feed.py` | Live feed collector: one Dhan WebSocket (Ticker + Quote for ~440 instruments), auto-reconnect with backoff, live state, 1-minute bars saved to SQLite, today's backfill from history; runs 09:00-15:35 on trading days. |
| `services/market-iq/app/dhan/history.py` | Nightly volume baselines for the scanners: the last 10 sessions of 1-minute bars per F&O stock from Dhan history (one request per stock, paced), averaged by minute of day into cumulative and 10-minute volume curves. |
| `services/market-iq/app/dhan/instruments.py` | Dhan instrument list: daily download into SQLite (segment-safe keys) and lookups for index IDs, index futures, F&O stocks and option strikes. |
| `services/market-iq/app/jobs/__init__.py` | Package: scheduled daily jobs. |
| `services/market-iq/app/jobs/scheduler.py` | Daily jobs in IST on trading days (holidays 08:20, token 08:30, instruments 08:45), each recorded in job_log. |
| `services/market-iq/app/main.py` | Internal FastAPI app (no public port): /healthz for Docker, /internal/* data for the PnL Lens API only (x-internal-key), and the daily jobs while it runs. |
| `services/market-iq/app/nse/__init__.py` | Package: NSE public data (session, holidays; later FII/DII and index weights). |
| `services/market-iq/app/nse/fiidii.py` | FII/DII cash flows (NSE, latest day only, saved every evening) and FII index futures from NSE's daily derivatives file (any past day, so 30 days are filled at once); CSV backfill for cash. |
| `services/market-iq/app/nse/holidays.py` | NSE F&O trading holidays (stored in SQLite) and is_trading_day(). |
| `services/market-iq/app/nse/session.py` | Polite NSE HTTP client: browser headers, home-page cookies, max 1 request per 2 s, one retry on 401/403. |
| `services/market-iq/app/nse/weights.py` | Nifty 50 and Nifty Bank constituents (niftyindices.com lists) and their index weights, estimated each day from our own 1-minute bars (the index moves as the weighted sum of its stocks' moves). |
| `services/market-iq/app/sheets.py` | Assembles the JSON for Sheet 1/2 (index: KPIs, sentiment, contributions, 5-minute candles with levels, time bar, ΔOI bars/donut/compass, chain rows, decoder) and Sheet 3 (market: breadth, FII/DII, momentum, R-factor, futures buildup, movers), live or at a past minute; every payload carries fresh + as_of. |
| `services/market-iq/app/state.py` | In-memory live state per instrument (LTP, OHLC, volume, OI, previous close/OI, last update) and the 1-minute bar builder; thread-safe. |
| `services/market-iq/app/store/__init__.py` | Package: SQLite storage. |
| `services/market-iq/app/store/db.py` | SQLite (WAL) connection and schema: token, instruments, 1-minute bars, option chain snapshots, spot snapshots, expiries, previous closes, FII/DII, FII index futures, index constituents and weights, job_log. |

### Core

| File | What it does |
|---|---|
| `apps/web/lib/api-browser.ts` | Browser-side calls to the API (/api/v1 on the same site): JSON helper and multipart upload; errors keep the API's { error, message }. |
| `apps/web/lib/api-client.ts` | How the website talks to the API: server components call it over the private network with the visitor's cookie; the browser calls /api/v1 on the same site. |
| `apps/web/lib/auth/country.ts` | Visitor country for server components (Cloudflare CF-IPCountry / CloudFront / X-Country). |
| `packages/shared/src/auth/request.ts` | Client IP and country for API routes. |
| `packages/shared/src/consent-text.ts` | The exact consent sentences shown to users and their policy version (no Node imports, so the website can use them too). |
| `packages/shared/src/consent.ts` | Consent wording and version (from consent-text.ts) plus the SHA-256 of the exact text, stored with each consent row. |
| `packages/shared/src/db.ts` | Minimal query interface (pg.Pool / pg.Client satisfy it) so shared SQL helpers work with the web pool and the API pool. |
| `packages/shared/src/file-crypto.ts` | Envelope encryption for raw statement files: AES-256-GCM with a random key per file, wrapped by a KEK from env (rule 7). |
| `packages/shared/src/jobs.ts` | Queue names and job payloads shared by apps/api (producer) and apps/worker (consumer). |
| `packages/shared/src/limits.ts` | App-wide limits (max files, file types, report lifetime). |
| `packages/shared/src/mail.ts` | Email sender (SMTP / Google Workspace, Resend, Amazon SES, or a local log file) and the email templates (sign-in code, research invite). |

### Styles

| File | What it does |
|---|---|
| `apps/web/app/blog.css` | REQ-7 blog: list, cards (also the landing preview), article typography, CTA card, editor preview. Uses the design tokens in globals.css. |
| `apps/web/app/desk.css` | Desk page: session line, calculator card (segment tabs, exchange pills, inputs, charges table, result tiles) and the disclaimer, on the site tokens. |
| `apps/web/app/globals.css` | Base app styles: colours, header, panels, buttons, forms, print rules. |
| `apps/web/app/landing.css` | Landing page styles: one system of centred titles, equal cards, sample dashboard, plans. |
| `apps/web/app/market.css` | Market page (live sheets): header with the data-freshness dot, sheet tabs, status list and disclaimer, on the site tokens. |
| `apps/web/app/motion.css` | Motion system (19 Oct 2026): easing/duration tokens, a CSS spring, page and view transitions, entrances, reveal-on-scroll, press/lift, sliding tab ink, shimmer, sheets. Reduced motion turns it all off. |
| `apps/web/app/report.css` | Report, Progress tab, analysing loader and admin console styles (shared by website and offline tool). |
| `apps/web/app/template.tsx` | Route transition: every navigation fades in and rises 10px (motion.css .mo-page); static with reduced motion. |
| `apps/web/app/workspace.css` | Workspace styles (file tabs, All files, +, plan card, MON-YY history with rename, lock message), ported from the offline tool. |
| `apps/web/components/motion/Loading.tsx` | Loading placeholder: a shimmering skeleton for sighted users; screen readers still hear "Loading…". |
| `apps/web/components/motion/MotionRuntime.tsx` | One small runtime for the motion system: reveal-on-scroll ([data-reveal] → .in), stagger indexes, sliding tab ink under every .tabs bar, count-ups ([data-count-up]), header glass on scroll, smooth in-page anchors. |
| `apps/web/lib/motion/viewTransition.ts` | withViewTransition(): runs a DOM/React update inside document.startViewTransition when available (cross-fade + slide, motion.css), otherwise directly. Never with reduced motion. |

### Database

| File | What it does |
|---|---|
| `packages/db/migrations/0001_schema.sql` | Core tables: users, otp_codes, payments, credits, reports, audit_log. |
| `packages/db/migrations/0002_app_role.sql` | Least-privilege lens_app role (no DELETE, no DDL). |
| `packages/db/migrations/0003_functions.sql` | create_report_with_credit(), purge_expired_reports(), delete_report(). |
| `packages/db/migrations/0004_auth.sql` | Email + Google sign-in columns; credits row created for every new user. |
| `packages/db/migrations/0005_admin.sql` | Roles, events, error_events, support_tickets, costs (admin console). |
| `packages/db/migrations/0006_admin_read_audit.sql` | Lets the app read the audit log for the support timeline. |
| `packages/db/migrations/0007_payments_plans.sql` | subscriptions table and grant_plan() used by the Razorpay webhook. |
| `packages/db/migrations/0008_roles_v2.sql` | Backend v2 roles: lens_worker (job worker) and lens_research (no login, for later). Base grants only. |
| `packages/db/migrations/0009_files_analyses.sql` | Uploaded statement files (encrypted, 30-day life), analyses (server jobs), file links, file access log, parse runs. |
| `packages/db/migrations/0010_trades_metrics.sql` | Normalised engine output: trades, fills, report_metrics, report_traits; new reports columns (title, MON-YY, file-set lock). |
| `packages/db/migrations/0011_consents.sql` | Append-only consent history (processing / research), current-consent view, and data export/delete requests. |
| `packages/db/migrations/0012_plans_v2.sql` | Server-side plan enforcement: create_report_from_analysis(), add_analysis_to_report() (file-set lock), owner-only admin_grant_plan(). |
| `packages/db/migrations/0013_purge_v2.sql` | Retention and deletion: purge_raw_files() (30 days), purge_drafts() (24 h), purge_otp_codes(), delete_report_v2(), delete_account(). |
| `packages/db/migrations/0014_research_ready.sql` | research schema: pseudonymised views over trades, metrics and traits, for users with research consent only. No ML. |
| `packages/db/migrations/0015_analysis_error_message.sql` | analyses.error_message: the engine's own user-facing text for a failed file (e.g. scanned PDF), shown word for word. |
| `packages/db/migrations/0016_analysis_file_reports.sql` | Per-file dashboards: each statement's own report (ReportV1) for analyses with 2+ files, shown as file tabs next to "All files". |
| `packages/db/migrations/0017_data_export.sql` | "Export my data": export_user_data(request) for the worker (only for a real export request in progress) and the archive's key columns. |
| `packages/db/migrations/0018_log_retention.sql` | Retention for logs (privacy policy draft): product/error events after 12 months, audit and file-access logs after 24 months. |
| `packages/db/migrations/0019_blog.sql` | REQ-7 blog: posts, slug redirects, a public view (the only thing the app role can read), and owner/admin-only SECURITY DEFINER functions that write the audit log. |
| `packages/db/migrations/0020_passwords.sql` | Email + password sign-in: password hash (scrypt), lockout counters, and sessions_valid_after (a password change signs out other devices). |
| `packages/db/migrations/0021_research_exports.sql` | Research datasets every 15 days: research_exports records, and read access for the worker to the pseudonymised research views (0014) only. |
| `packages/db/migrations/0022_user_admin.sql` | Admin user management: restrict / unrestrict (owner, admin) and delete (owner) as role-checked, audited functions; research consent invites sent by email. |
| `packages/db/migrations/0023_credits_spec.sql` | Credits spec (19 Oct 2026): "+" refused once the report's plan window has ended; user_reports_left() = usable reports (active plans only). |
| `packages/db/migrations/0024_plan_reminders.sql` | 30-day plan check-up reminders: one active reminder per user (a date), sent once from 09:00 IST by the api (the only service with mail egress). |
| `packages/db/migrations/0025_research_links.sql` | Research datasets stay pseudonymised for download, but PnL Lens keeps the link: research_export_reports (report pseudonym → report) and an owner-only, audited research_lookup(). |
| `packages/db/migrations/0026_plan_snapshots.sql` | The 30-day plan as it was given to the user (rules, metrics, targets), kept so the next report can score it (check-up: Met / Missed per rule). |
| `packages/db/migrations/0027_trade_journal.sql` | Trade journal: the user's own setup, tags, emotion and note per trade (keyed by the trade's identity, so a note follows the trade into every report); private (never in research); in "Export my data"; removed with the account. |
| `packages/db/migrations/0028_report_capital.sql` | Optional "capital used" per report (analysis roadmap B1): the user's own figure, in the report's currency, so results can be shown as % returns and % risk. Never required. |
| `packages/db/migrations/0029_weekly_digest.sql` | Weekly summary email (analysis roadmap B5): an opt-in flag per user (off by default) and one row per user and week, claimed before sending so the email goes out at most once a week. |
| `packages/db/migrations/0030_benchmarks.sql` | Peer benchmarks (Release C): per segment ("India · Index options", "All traders") and metric, the number of traders and the quantiles (p5…p95) of consenting traders' values; built nightly by the worker from the research views. |
| `packages/db/migrations/0031_market_daily.sql` | Market context (India only): daily closes of NIFTY 50, NIFTY BANK and India VIX, fetched automatically by the api (Upstox public history, NSE as fallback), and a sync status row per symbol for monitoring. |
| `packages/db/migrations/0032_founding_traders.sql` | Founding traders (share card v2): users.founding_no 1–1000, given once on a user's first paid plan (or a manual grant the owner marks as founding), never to staff or test accounts; users.is_test; a gap-free counter. |
| `packages/db/migrations/0033_desk_reference.sql` | Desk (spec v1.0, PR 1): reference data (market calendar 2026, expiry calendar, instrument master, charge rates with effective dates, brokerage plans) and per-trader desk_settings; seeds the 1 Apr 2026 rates and 2026 NSE holidays. |
| `packages/db/migrations/0034_desk_events_headlines.sql` | Desk (spec v1.0, PR 2): scheduled events (provider, generated and manual, with a change history), overnight headlines (title, source, time, link and category only, never a body) and the status of each feed. |
| `packages/db/migrations/0035_trader_profiles.sql` | Trade Check foundation (architecture doc 24 Nov 2026, phase 1): per-trade features, the trader's pattern profile (baselines + segment patterns, versioned, swapped atomically), the worker's read of live reports' trades; cleared on account deletion and in "Export my data". |
| `packages/db/migrations/0036_trade_check_plans.sql` | Trade Check phase 2 (architecture doc §5, §8): the trader's own rules, the day's trade plan and its typed lines (parsed, features, check result, decision: edited / removed / kept with a reason), the pre-trade checklist, chips shown and acted on; the trader's usual size per instrument on the profile; all per user, cleared on account deletion, in "Export my data". |
| `packages/db/migrations/0037_plan_actuals.sql` | Trade Check phase 3, "actuals" (architecture doc §8.6–8.7): per plan line taken or not with its result (by the trader, or matched from their next tradebook), trades taken that were not in the plan (journal), and each day's plan-vs-actual score; cleared on account deletion, in "Export my data". |
| `packages/db/migrations/0038_plan_day_limit.sql` | The Desk's daily loss limit set for one day (owner request, 30 Nov 2026): the amount, where it came from (typed, the sum of the day's stop-losses, or the trader's usual limit) and when it was set; part of the day's plan, so it is in "Export my data" and removed with the account. |
| `packages/db/migrations/0039_launch_interest.sql` | Launch interest (owner, 27 Dec 2026): "I'm interested" taps while login and payments are coming soon, counted per kind (and per plan for payments), with an optional email to tell the visitor when it opens. |
| `packages/db/optional/pg_cron.sql` | Optional: schedule the purge inside Postgres if pg_cron is available. |
| `packages/db/scripts/seed-dev.mjs` | Applies seed.sql (dev user with credits) — only when SEED_DEV_DATA=true (set by infra/compose.dev.yml only). |
| `packages/db/scripts/setup-roles.mjs` | Creates/updates the login roles lens_app and lens_worker with passwords from env (runs after migrations, as superuser). |
| `packages/db/seed.sql` | Local development seed (dev user with a Snapshot plan and matching credits). Never run in production. |
| `packages/db/src/client.ts` | Kysely connection factory per role (lens_app for the api, lens_worker for the worker) with the existing SSL/CA env handling. |
| `packages/db/src/errors.ts` | Typed errors for the business-rule codes raised by the SQL functions (P0001 'no_plan', 'report_files_full', …). |
| `packages/db/src/index.ts` | Public entry of @pnl-lens/db: connection factory, table types, typed queries and errors for the api and worker. |
| `packages/db/src/normalise.ts` | Maps one engine ReportV1 to rows for trades, report_metrics and report_traits (pure; used by the worker store step), plus the file-set fingerprint. |
| `packages/db/src/queries/analyses.ts` | Uploads and analysis jobs: create an upload (api, lens_app), D11 counters, job status and the idempotent store step (worker, lens_worker). |
| `packages/db/src/queries/blog.ts` | REQ-7 blog: public reads (published posts per site, redirects, feed) and owner/admin writes through the blog_admin_* SQL functions. |
| `packages/db/src/queries/plans.ts` | Plans: the user's plan card (allowance, validity, statements per report) and the owner-only manual grant (D5). |
| `packages/db/src/queries/privacy.ts` | Consent history, data export/delete requests, account deletion, and the scheduled purge/sweep jobs (worker). |
| `packages/db/src/queries/reports.ts` | Reports (api, lens_app): claim an analysis, add files (file-set lock), rename, delete, MON-YY history, Progress history, trades. |
| `packages/db/src/queries/users-admin.ts` | Admin user management: restrict / unrestrict and delete through the role-checked database functions (0022). |
| `packages/db/src/types.ts` | Kysely table types for the schema after migration 0019 (hand-written; every table is exercised through these types by test/db/*). |

### Ops

| File | What it does |
|---|---|
| `apps/api/scripts/build.mjs` | Bundles apps/api with esbuild into dist/main.js: workspace packages (db, shared, engine/extract) inlined, npm dependencies left external. |
| `apps/web/app/healthz/route.ts` | Liveness of the web container (Docker healthcheck). The web app has no database; readiness of the system is GET /api/v1/ready. |
| `apps/worker/scripts/build.mjs` | Bundles the worker (dist/main.js) and the engine child process (dist/engine-child.js) with esbuild; engine_version fixed from the engine sources. |
| `infra/scripts/audit.mjs` | Production dependency audit for CI: fails on high/critical advisories unless allow-listed with a reason and an end date (infra/security/audit-allowlist.json). |
| `infra/scripts/gen-env.mjs` | Fills .env with random secrets for every stack variable that is missing. Never changes or prints existing values. |
| `infra/scripts/storage-init.mjs` | One-off, idempotent Garage setup via its admin API: node layout, private bucket, and least-privilege S3 keys. |
| `packages/db/scripts/migrate.mjs` | Applies packages/db/migrations in order (runs as the pre-deploy job). |
| `packages/db/scripts/purge.mjs` | Nightly purge of expired reports (DigitalOcean scheduled job). |
| `packages/db/scripts/reset-founding.mjs` | Before launch only: clears all founding trader numbers and restarts the counter at 1 (testers got numbers during testing). Refused once any order is paid. |
| `packages/db/scripts/rewrap-keys.mjs` | Key rotation: re-wraps every file and export key from older FILE_KEK_<ID>s to the current FILE_KEK_ID. Objects in storage are not touched. |
| `packages/db/scripts/seed-admin-demo.mjs` | Fills a local database with demo admin data (refuses production). |
| `scripts/gen-index.mjs` | Regenerates the file table in docs/INDEX.md from the @file/@area/@what headers. Run: npm run docs:index |

### Offline

| File | What it does |
|---|---|
| `apps/web/offline/admin_console.js` | Standalone admin dashboard renderer with a "view as role" switcher. |
| `apps/web/offline/app_offline.css` | Offline tool styles (workspace, plan card, history, upload notices). |
| `apps/web/offline/app_offline.js` | Offline tool logic: plans, report library (IndexedDB), month-grouped history with rename, workspace. |
| `apps/web/offline/build_admin.py` | Builds the standalone admin dashboard HTML from the demo database. |
| `apps/web/offline/build_offline.py` | Builds the single-file offline sites/tool from a running server (--country, --other, --tool). |

### Tests

| File | What it does |
|---|---|
| `apps/api/test/auth.test.ts` | Sign-in (email code), session cookie, /me, /plans, CSRF origin check, consents, export and account deletion, health/ready — on real Postgres. |
| `apps/api/test/benchmarks.test.ts` | How you compare: the report's segment, "not enough traders yet" without quantiles, the share it beats from stored quantiles (own segment first, else all traders, lower-is-better flipped), owner only. |
| `apps/api/test/blog.test.ts` | REQ-7 blog API: roles (403 for support/finance/analyst/user), CRUD, publish visibility, Markdown sanitising, slug redirects, image upload checks (WebP + 1200×630), cache headers, sign-up/upload attribution. |
| `apps/api/test/desk-feeds.test.ts` | Desk PR 2 on a real database: headlines (dedupe by link and by title within 6 h, 7-day retention, failing feed -> "unavailable"), events (create/update/hide/show with history, manual rows never overwritten), generated open/holiday/expiry rows, the expiry + lot-size copy from Market IQ, the calendar check alert, GET /desk/today and the admin events endpoints; PIB releases (stored once with their first-seen time, a refusal recorded and backed off); sample events and headlines cleared once the providers are off. |
| `apps/api/test/desk-profile.test.ts` | GET /desk/profile: sign-in, then an active plan and a live report are needed; watch-outs from the latest live report (traits, costliest cluster, a strength; the report's words; no advice wording), the report named and linked, the date line and the tradebook hint; each trader sees only their own; report changes ask for a rebuild; GET /reports/:id carries the Desk's plan vs actual for the report's period. |
| `apps/api/test/desk.test.ts` | Desk API on the real seeded rates (migration 0033): public config and calculator (spec B2.6 golden to the paisa, rate set by date, position size), the trader's settings, owner/admin editing of rates, brokerage plans and the calendar (permission + audit). |
| `apps/api/test/digest.test.ts` | Weekly summary: prefs on/off, unsubscribe link (good and bad token), sender: only opted-in active users with a report, from Monday 09:00 IST, once a week, with focus rules, report link and a working unsubscribe link. |
| `apps/api/test/events.test.ts` | POST /events: allow-listed names only; visitors may send only the landing events (REQ-4); journey events from signed-in users (REQ-2). |
| `apps/api/test/helpers.ts` | API test helpers: app on a fresh migrated database (lens_app connection), session cookies, multipart bodies, captured mail. |
| `apps/api/test/journal.test.ts` | Journal API: save, list, update, empty removes, delete; validation (emotion, tags, sizes); private to each user; signed-out 401. |
| `apps/api/test/launch.test.ts` | Launch gate: invite-only sign-in refuses unlisted emails on every route before an account exists; "I'm interested" counts, emails need consent, the owner-only CSV. |
| `apps/api/test/market-iq.test.ts` | Market IQ access on the server: the flag (off/owner/paid), staff, India only, an open plan window; the status call sends the internal key and reports an unreachable service as 503. |
| `apps/api/test/market.test.ts` | Market data: automatic sync (Upstox, only the missing days, retries, NSE fallback, status and stale flag when both fail) with a fake network; the report route (India only, masked for other markets, owner only). |
| `apps/api/test/openapi-doc.ts` | Builds the app with placeholder dependencies (no database connection is opened) to read its OpenAPI document. |
| `apps/api/test/openapi.test.ts` | apps/api/openapi.json matches the routes (regenerate: npm run openapi -w @pnl-lens/api); global and sign-in rate limits. |
| `apps/api/test/password.test.ts` | Email + password sign-in: start → code for new emails, required password after the first code, password login, lockout, forgot, change needs a fresh sign-in, other devices signed out, no hash leaks. |
| `apps/api/test/payments-admin.test.ts` | Payments (off mode, Checkout verify, webhook signature, replay idempotency, legacy path) and admin RBAC (tabs, roles, audit, owner-only grant). |
| `apps/api/test/plan.test.ts` | 30-day plan: owner-only PDF (2 pages, links, audited, no-store), plan snapshot + check-up on the next report, public .ics, reminders (set/replace/cancel/validate), sender claims before sending and sends once. |
| `apps/api/test/research.test.ts` | Research dataset routes: owner only (403 for admin, support, finance, analyst, user), Build now (one at a time), download decrypts and is audited, expired → 404. |
| `apps/api/test/sniff.test.ts` | Upload type check: every engine fixture is accepted with the engine's kind; executables, images, wrong ZIPs and binaries posing as CSV are refused. |
| `apps/api/test/trade-check.test.ts` | Trade Check phase 2 API on a real database: plan + report gate, context, suggestions (accept once, dismiss, never again), a typed line checked and stored (rule ✕ + history !), the browser's check() on the same context gives the stored result, unclear lines refused with the fields, rules re-checked over the day, remove / keep (reason required) / edit, per-trader isolation, checklist, chips logged, the check time, actuals (taken or not with the result, trades not in the plan, the day's score and last 30 days, stop after N |
| `apps/api/test/uploads.test.ts` | Uploads and reports on real Postgres: consent, type/size/plan/D11 limits, encryption at rest, queueing, status, save (credits), "+" lock, rename, delete, lifetime trades, capital. |
| `apps/api/test/users-admin.test.ts` | User management API: permissions, list + research statuses, "Request reports" rules and email, one-click consent link (single use, expiry), restrict ends sessions and sign-in, delete with typed email. |
| `apps/worker/test/actuals.test.ts` | Plan lines matched to a real tradebook (golden Zerodha, 3 Mar 2025) on a real database: matched trades and results stored per line, the day scored from the tradebook (its unmatched trades are off-plan), a typed result loses to the match, a later tradebook without the trade clears the match, and the worker cannot read other tables. |
| `apps/worker/test/benchmarks.test.ts` | Peer benchmarks build: only consenting traders, each once per segment (latest report), quantiles only for groups of 50+, the table replaced atomically, no ids stored; grants. |
| `apps/worker/test/export.test.ts` | "Export my data" on a real database: complete archive (JSON + original statements), encrypted at rest, access logged, expires after 7 days. |
| `apps/worker/test/global-setup.ts` | Builds the worker bundles once before the tests (the engine child process runs from dist/, as in the image). |
| `apps/worker/test/helpers.ts` | Worker test helpers: encrypted uploads of real fixtures (as the API stores them), pipeline deps with the real engine child, golden cases. |
| `apps/worker/test/hostile.test.ts` | Hostile files: a parse that runs too long is killed, one that exhausts memory crashes only its child; the worker carries on and the job fails cleanly. |
| `apps/worker/test/pipeline.test.ts` | Every golden case through the real pipeline (encrypted storage → engine child → DB): stored report equals the parity output; failures cost no credit. |
| `apps/worker/test/profile.test.ts` | Trade Check profile rebuild on a real database: features for every stored trade, baseline and patterns from a golden report, a second copy of the same statement counted once, versions switched atomically (two at once stay consistent), old versions dropped, no reports = no profile, the nightly catch-up list, grants, export and account deletion. |
| `apps/worker/test/queue.test.ts` | Real sample files through the real queue (API producer → Redis → worker consumer); retries then dead letter; nightly purge and storage sweep. |
| `apps/worker/test/research.test.ts` | Research dataset: only opted-in users, encrypted at rest, 4 CSVs + README, no emails/names/file names/internal ids, per-export report pseudonyms, links kept for the owner's audited lookup, consent withdrawal, expiry sweep, worker role limits. |
| `packages/db/test/db/blog.test.ts` | REQ-7 blog in the database: app role reads the public view only, owner/admin-only functions, audit rows, visibility rules, slug redirects. |
| `packages/db/test/db/capital.test.ts` | Report capital (0028): set and clear by the owner only, limits enforced, app may update only that column (and title), included in "Export my data". |
| `packages/db/test/db/credits.test.ts` | Credits spec (19 Oct 2026) acceptance checks in the database: reports left, "+" free up to the limit, failed files and deletes spend/return nothing, plan window, soonest-expiring first. |
| `packages/db/test/db/desk.test.ts` | Desk reference data (0033): seeded rate sets (1 Apr 2026 for every segment and exchange plus the earlier F&O STT), default brokerage plans, calendar and 2026 NSE holidays; grants (app edits reference rows, never deletes rates; worker read-only); desk settings per user, cleared on account deletion, in the data export; events and headlines (0034): events are never deleted, their history is append-only, the worker has no access; Trade Check plans and rules (0036): a kept line needs a reason, the app never deletes, export and |
| `packages/db/test/db/digest.test.ts` | Weekly summary (0029): opt-in off by default, the app may switch it, one send per user and week, closing the account turns it off and clears the sends. |
| `packages/db/test/db/founding.test.ts` | Founding trader numbers (0032): given once and in order, on a paid plan or a manual grant marked founding, never to staff or test accounts, never past 1000, no gaps after a rolled-back grant; reset only before the first paid order; in the data export; app roles cannot touch the counter. |
| `packages/db/test/db/harness.ts` | DB test harness: fresh database per suite on the throwaway test Postgres, real migrate + setup-roles scripts, role-scoped clients, fixtures. |
| `packages/db/test/db/journal.test.ts` | Trade journal (0027): save, update, empty = removed, one per trade, app grants (no access for the worker or research), included in "Export my data" with the 30-day plans and reminders, removed when the account is closed. |
| `packages/db/test/db/migrations.test.ts` | Migrations apply from 0001 on an empty database and on top of a 0007 database with old data; the old web flow keeps working. |
| `packages/db/test/db/plan-reminders.test.ts` | Check-up reminders (0024): one active per user, lens_app may only cancel (not change dates or mark sent), worker has no access, claim is once-only. |
| `packages/db/test/db/plan-snapshots.test.ts` | Plan snapshots (0026): app may save and read but not change; one per report and day; the check-up picks the newest plan made before a report; closing the account removes plans and reminders. |
| `packages/db/test/db/plans.test.ts` | Server-side plan rules: create_report_from_analysis (all refusal reasons, races), file-set lock, owner-only manual grant, webhook replay. |
| `packages/db/test/db/privacy.test.ts` | Rule 7 in the database: consents, 30-day file purge with key shredding, draft purge, report delete, account delete, research views. |
| `packages/db/test/db/research-links.test.ts` | Research links (0025): worker may insert but not read report links; research_lookup is owner-only, needs a reason, needs the dataset for report codes, audits every lookup, shows deleted accounts as deleted. |
| `packages/db/test/db/rewrap.test.ts` | Key rotation: rewrap-keys.mjs moves every file key from k1 to k2; files still decrypt; dry run changes nothing; re-running is safe. |
| `packages/db/test/db/roles.test.ts` | Least privilege (rule 4): what lens_app, lens_worker, lens_research and PUBLIC can and cannot do after migration 0014. |
| `packages/db/test/db/store.test.ts` | Worker store step on a real database: every golden report stored as payload + trades + metrics + traits in one transaction, idempotent. |
| `packages/db/test/db/user-admin.test.ts` | User management functions (0022): who may restrict or delete whom, sessions end on restrict, delete anonymises, audit rows; research_invites grants. |
| `packages/db/test/normalise.test.ts` | Engine output -> table rows, for every golden report (no database needed); file fingerprint matches the offline tool. |
| `packages/db/tests/01_functions.sql` | SQL tests for the database functions and the app role restrictions. |
| `packages/engine/test/behaviour.test.ts` | 100-trait library: uniqueness, wording, variety. |
| `packages/engine/test/engine.test.ts` | Engine: formats, accounting, symbols, auto-detection, combining files, progress. |
| `packages/engine/test/extract.test.ts` | PDF, DOCX and legacy DOC reading matches the CSV originals. |
| `packages/engine/test/golden.test.ts` | Engine parity: every fixture through the Node runner must equal the stored golden JSON byte for byte. |
| `packages/shared/test/benchmarks.test.ts` | Peer benchmarks: segment from the main instrument group, metrics from trades (same with research-view field names), quantiles, and percentiles (direction, clamping, interpolation). |
| `packages/shared/test/capital.test.ts` | Capital %: return, a year at this pace (only for 30+ days), average/largest loss, worst day, drawdown and the 1% / 2% loss counts on a hand-made case; null without capital; finite on every golden report. |
| `packages/shared/test/deep.test.ts` | Deep dive statistics: consistency/risk by day, R-multiples, weekday × hour heatmap and days to expiry: correct on small hand-made cases, finite and complete on every golden report, null when the statement cannot show them. |
| `packages/shared/test/desk-charges.test.ts` | Desk calculator: the spec B2.6 golden example to the paisa (charges only and with slippage), one case per segment, delivery STT on both sides, the brokerage cap, STT rounding flag, rate set by date, position size (lots, zero-lot message, costs included), session state. |
| `packages/shared/test/desk-checkup.test.ts` | Trade Check in the report: the Desk's days summed for a report's period (only days with a plan or a logged trade), and the 30-day check-up's "written plan" and "no unplanned trades" rules scored from the Desk only after 5 Desk days, measured counts updated. |
| `packages/shared/test/desk-pib.test.ts` | PIB headlines: the RSS reader (title, link, PRID, CDATA, entities, items without a link), English only (the Hindi feed PIB sent on 1 Dec 2026 gives nothing), the market filter, one release once, the source "PIB, Government of India", first-seen time, an honest request (our own User-Agent) and a 403 reported as a refusal, NEWS_PROVIDER=pib, nothing stored but the headline, and no advice wording. |
| `packages/shared/test/desk-providers.test.ts` | Desk providers: headlines keep only title/source/link/time/category (HTML stripped, bad links and future times refused), title keys for dedupe in any script; impact mapping; generated market-open/close, holiday and expiry rows follow the calendars (including the Sept 2025 Thursday -> Tuesday change), fakes are labelled. |
| `packages/shared/test/drill.test.ts` | Drill-down parity: for every golden report and every drillable cluster view, the trades the renderer's DRILL rules pick are exactly the engine's bucket (same count, same P&L). |
| `packages/shared/test/edge.test.ts` | Edge verdict and projection: deterministic, sensible on clear cases (always winning, coin flip, always losing, too few), finite and ordered on every golden report. |
| `packages/shared/test/journal.test.ts` | Journal stats: notes match trades by trade identity (also across reports), groups by setup / tag / emotion add up, best and worst need 2+ trades. |
| `packages/shared/test/journey.test.ts` | REQ-2 journey rules: steps done only when really met and included in the plan, locks name the unlocking plan, score line, next action. |
| `packages/shared/test/lifetime.test.ts` | Lifetime merge: a re-uploaded statement adds nothing, overlapping statements count shared trades once, identical trades within one file stay separate, currencies never mix, months and report shares add up. |
| `packages/shared/test/mail.test.ts` | Email drivers: console writes the log; smtp (Google Workspace) connects with TLS and the App password from env, and sends the code email. |
| `packages/shared/test/market.test.ts` | Market context: index change over the period, VIX bands and index-move bands on the entry day (BANKNIFTY trades use NIFTY BANK), coverage and nulls, your return with capital. |
| `packages/shared/test/next.test.ts` | safeNext(): same-site paths pass; every off-site trick (//, /\, tabs/newlines, schemes) falls back. |
| `packages/shared/test/otp.test.ts` | Email one-time code helpers. |
| `packages/shared/test/password.test.ts` | scrypt password hashing: round trip, wrong password, unique salts, the dummy hash never matches, and the password rules. |
| `packages/shared/test/payments.test.ts` | Razorpay checkout and webhook signature verification. |
| `packages/shared/test/plan-score.test.ts` | 30-day plan check-up scoring on the golden reports: metrics match the plan's own numbers, better trading scores Met, habit-only rules are not measurable, trades since the plan are used when there are enough. |
| `packages/shared/test/plan.test.ts` | 30-day plan generator on every golden report: always 5 Do + 5 Don't, real numbers, deterministic, habits only. |
| `packages/shared/test/pricing.test.ts` | REQ-3: plan durations and prices from the single source of truth, the wording built from them, and no stale copy left in the repo. |
| `packages/shared/test/rbac.test.ts` | Role permissions and error fingerprinting. |
| `packages/shared/test/rewind.test.ts` | Rewind (what-if replay) on the golden reports: no rules = the real result; each rule does exactly what it says; stops never make a trade worse; date rules need dates; the 30-day plan becomes Rewind settings. |
| `packages/shared/test/share.test.ts` | Share card ("My Trading Discipline") on every golden report: no results, returns, percentages, money, names, securities or underlyings (legal safety rule); the disclaimer always present (SEBI named for India); deterministic slot filling; formats; layout fits; the committed QR reads back as SHARE_URL. |
| `packages/shared/test/trade-check-actuals.test.ts` | Trade Check phase 3: a line's outcome (tradebook match wins over what was typed), the day's plan-vs-actual score (planned, taken, off-plan, on/off-plan P&L, rules kept), matching tradebook trades to lines (instrument, strike, side, date; more fills join the first match; the rest of a planned day is off-plan), and the rules that need the day so far (stop after N losses, trades a day incl. off-plan). |
| `packages/shared/test/trade-check-form.test.ts` | Desk plan form (owner request, 30 Nov; quantity only since 3 Dec): validateLine field rules and the same ParsedLine as a typed line; the chosen expiry used for the checks; risk per trade checked only when the day has a stop-loss; today's loss limit (and no second chip from the standing rule); watch-outs from the report (traits, costliest cluster, strength) on the golden reports with no advice wording. |
| `packages/shared/test/trade-check-lines.test.ts` | Trade Check phase 2: the plan-line parser (doc example, futures, equity, side first, time, every error), a plan line and a stored trade with the same facts get identical features (property test), dte 0 on expiry day either side of the Sept 2025 change, check() on the doc example (rule ✕ + history !), every rule kind, history thresholds and limits, no-profile and new-instrument lines, stability, speed, the advice scan of every chip, and rule suggestions (weak habits, 30-day plan, settings; never twice). |
| `packages/shared/test/trade-check-profile.test.ts` | Trade Check phase 1: features (dte from the contract expiry across the Sept 2025 Thursday -> Tuesday change, unavailable features of statements), Wilson/shrinkage/recency, the doc's expiry-day example flagged weak with its exact line, minimum evidence, stability, golden reports vs hand-checked numbers, overlapping reports counted once, watch-out picking, and the advice-wording scan. |
| `services/market-iq/tests/__init__.py` | Package marker for the Market IQ tests. |
| `services/market-iq/tests/conftest.py` | Test setup: the daily jobs never start during tests; the IST trading day is pinned to the fixtures' day (12 Nov 2026). |
| `services/market-iq/tests/test_app.py` | Internal API: /healthz open, every /internal/* call needs the shared key (missing key = 503, wrong key = 401), status carries no secrets; the Desk's instrument reference needs the key too. |
| `services/market-iq/tests/test_calc.py` | Phase 6 formulas on small hand-made inputs with known answers: ATM/step/window, PCR, max pain (5-strike chain), ATM IV, S/R, ΔOI totals, donut, compass, buildup tags, sentiment bands (positioning wording only), decoder lines, contributions check line, scanners. |
| `services/market-iq/tests/test_chain.py` | Option chain on a real (trimmed) Dhan response: parsing, 3 s rate limit per underlying + expiry, 60 s snapshots without all-zero strikes, reading the chain back at a time, stale marking, expiry fallback, clean-up, the future rolling to the next contract after expiry. |
| `services/market-iq/tests/test_feed.py` | Live feed: packet parsing (several per frame, IST trade time, float prev OI), subscription batches, 1-minute bars, a full run against a fake Dhan WebSocket (subscribe, reconnect, saved bars) and today's backfill. |
| `services/market-iq/tests/test_history.py` | Volume baselines: cumulative and 10-minute curves averaged over sessions, the last 10 sessions kept, the nightly job paced and tolerant of a failing stock, lookup at a minute of day. |
| `services/market-iq/tests/test_instruments.py` | Instrument list on a sample of the real Dhan file: kept rows, segment-safe key, index IDs, futures, F&O stocks, strikes, holidays, the Desk's expiries and lot sizes. |
| `services/market-iq/tests/test_nse_flows.py` | Phase 5 on real NSE files: FII/DII cash parsing, the FII index futures row of the derivatives .xls, the evening job (cash + missing futures days), CSV backfill, constituents, and index weights recovered from minute bars. |
| `services/market-iq/tests/test_scheduler.py` | Daily jobs: IST times, skipped on holidays, failures recorded without crashing, token job waits for .env. |
| `services/market-iq/tests/test_sheets.py` | Phase 7 assembly: a full Nifty sheet from the real chain fixture + minute bars (KPIs, sentiment, chain rows with tags and ITM, 5-minute candles with futures volume, time bar, contributions), replay at a past minute, the decoder, Sheet 3 from live state, and the internal routes. |
| `services/market-iq/tests/test_token.py` | Dhan token manager with mocked HTTP: login, reuse, renewal on expiry and rejection, clear errors, no secrets in logs. |
| `tests/e2e-web/blog.spec.ts` | REQ-7 blog end to end: owner drafts, previews, publishes, unpublishes, schedules; /blog, article, landing preview, sitemap; raw-HTML SEO; sanitising; support sees no Blog tab; events. |
| `tests/e2e-web/credits.spec.ts` | Credits spec (19 Oct 2026) in the browser: "N reports left" pill and "Plans" menu, plan card wording, free preview (3 numbers, 2 insights, blurred, from ₹99/$9), plan window end, no "credit" on customer screens. |
| `tests/e2e-web/desk.spec.ts` | Desk: a visitor sees the calculator with the spec B2.6 golden numbers (charges only and with slippage), segments and exchanges switch, the disclaimer is shown; a signed-in trader saves risk and slippage, sees today's events (timeline, tags) and overnight headlines (new tab, unavailable state); an admin adds and hides an event in the console; watch-outs go from "needs a plan" to "upload a statement" to the worker-built profile of a real tradebook; the trade plan form (dropdowns and boxes, field errors, the table, risk per trade |
| `tests/e2e-web/digest.spec.ts` | Weekly summary email: off by default, turned on in Your data, the email arrives once with focus rules and the report link, and its "Stop these emails" link turns it off (button, no sign-in). |
| `tests/e2e-web/edge.spec.ts` | Edge tab: verdict, next-100-trades projection, how you compare (waiting, then from stored benchmarks), capital % (add, kept after reload, remove), consistency and risk by day, R-multiples, weekday × hour heatmap; the same numbers on a reload; no sideways scroll on a phone. Drill-down: a cluster row opens Positions filtered to its trades. |
| `tests/e2e-web/helpers.ts` | E2E helpers: sign in (password, or an emailed code from the API's console mail log then the required password), give a user a plan, run SQL as the admin. |
| `tests/e2e-web/instagram.spec.ts` | REQ-6 Instagram section: scroll-linked row (card 1 → 4), manual takeover, reduced motion, video play rules, exact copy, no Meta requests, no layout shift. |
| `tests/e2e-web/journal.spec.ts` | Trade journal: add a setup, tags, emotion and note to trades, see "what your journal shows" by setup/tag/emotion, the note follows the trade into another report of the same statement, remove a note. |
| `tests/e2e-web/journey.spec.ts` | REQ-2 journey bar and "What's next" card end to end: Single 2/5 with locks, later month completes step 3, locked step opens pricing, phone view, events in admin. |
| `tests/e2e-web/landing.spec.ts` | REQ-4: on a 390x844 phone pricing starts within 4 screen-heights; See plans / nav / pill reach it; mobile card order; no section lost; landing events stored. |
| `tests/e2e-web/lifetime.spec.ts` | Lifetime view: the dashboard link appears with 2+ reports; the same statement uploaded twice counts once; Summary only while Edge, Rewind and Journal are on hold (owner, 3 Dec 2026); one report shows the "needs two" message. |
| `tests/e2e-web/login.spec.ts` | Sign-in card: new email → code → required password → dashboard; password sign-in sends no code; wrong password; forgot → code → new password; the set step can't be skipped; layout at 320/390/1440. |
| `tests/e2e-web/manual.spec.ts` | User manual: India and Global editions at /manual (Market context on hold since 3 Dec 2026; the Desk section in both, with the Global note), the edition switch, the contents links, and a "User manual" link on the landing page, for visitors and in the signed-in header; pricing cards promise only built features. |
| `tests/e2e-web/market-iq.spec.ts` | Market page, on hold for this release (owner, 3 Dec 2026): nobody, not even the owner, sees the link or the page. When it is back (flag "owner", the stack default): the owner sees the Market link and the page with sheet tabs, data service status and the disclaimer, without sideways scroll on a phone; a paying user sees neither. |
| `tests/e2e-web/market.spec.ts` | Market context (India only): an Indian report shows NIFTY over the period and results by VIX level and index move; a non-Indian (crypto) report shows no market section at all. |
| `tests/e2e-web/motion.spec.ts` | Motion system (19 Oct 2026): reduced motion = no animation and everything visible; reveal-on-scroll ends visible; sliding tab ink follows the selected tab; sign-in steps work with View Transitions. |
| `tests/e2e-web/owner-feedback.spec.ts` | Owner feedback of 3 Dec 2026: the upload title is larger and "Check your files before you upload." opens from an ⓘ (not the file picker; Esc and the ⓘ close it); "Your reports" sits in a yellow box; the landing header has no scrollbar and one-line links; Edge, Rewind and Journal tabs are on hold. |
| `tests/e2e-web/plan.spec.ts` | 30-day plan: "30-day plan" button at the top right of a report downloads the PDF; "Remind me" turns on a check-up email, shown in Your data, sent once when due; the next report's Progress tab scores the plan. |
| `tests/e2e-web/privacy.spec.ts` | Data rights in the browser: research opt-in toggle, export my data (worker builds the ZIP, download works), delete my account. |
| `tests/e2e-web/reports.spec.ts` | Consent boxes (Terms/Privacy links, research unticked) and finding/renaming reports: dashboard search, sort, rename; rename on the report page; the dashboard is one centred column. |
| `tests/e2e-web/research.spec.ts` | Research datasets end to end: the owner builds one now (the real worker, storage and encryption), downloads the ZIP; finds who a subject or report code belongs to (audited); an admin has no Research tab. |
| `tests/e2e-web/rewind.spec.ts` | Rewind tab: replay the report's trades with rules (30-day plan preset, stop, chips, reset); the result, curve and per-rule list update; no sideways scroll on a phone. |
| `tests/e2e-web/score-card.spec.ts` | REQ-1: the Progress score card's level labels never overlap, at every level and width, in Chromium (Chrome/Edge) and WebKit (Safari). |
| `tests/e2e-web/share-visual.spec.ts` | Share card v2 pixels: the real drawing code (share-draw.ts) bundled onto a blank page with the site's Manrope, two golden reports as Card and Story compared with stored snapshots, and the QR on the drawn card decodes to the share URL. Needs no stack. |
| `tests/e2e-web/share.spec.ts` | Share progress ("My Trading Discipline"): discipline tiles only (no results, returns, money or securities) and the SEBI disclaimer, the hero picker, locked chips when every tile is needed, Card (1080×1728) and Story (1080×1920) downloads with a readable QR, the founding badge from /me and its toggle, the use recorded with its choices; a QR visit is counted. |
| `tests/e2e-web/user-admin.spec.ts` | User management end to end: owner requests reports → email → one-click Yes → Included; restrict signs the user out; delete with typed email; admin and support limits. |
| `tests/e2e-web/workspace.spec.ts` | Browser end to end on the stack: sign in → upload with consent → loader → report (8 tabs) → "+" → file tabs/All files → rename in history → second device → remove → delete. |
| `tests/load/prepare.mjs` | Load test setup: creates N test accounts (load-NN@load.invalid) in the running dev stack and writes a session token for each to .load/tokens.json. |
| `tests/load/uploads.js` | k6 scenario: N users each upload statements at the same moment and follow their analysis to ready (latency, time to ready, failures). |
| `tests/stack/stack.test.ts` | Dev stack checks: all services healthy, only Caddy published, internal network isolated, least-privilege DB/Redis/storage. |
| `tests/visual/capture.mjs` | Screenshots of every page at 1440 and 390 px (before/after comparisons for "keep the UI exactly", rule 8). |
| `tests/visual/compare.mjs` | Pixel comparison of two screenshot folders (from capture.mjs); writes diff images and prints the share of changed pixels per page. |

### Blog

| File | What it does |
|---|---|
| `apps/web/app/blog/[slug]/page.tsx` | REQ-7 article page: server-rendered text, SEO metadata (canonical, Open Graph/Twitter, robots, hreflang), JSON-LD BlogPosting + BreadcrumbList, 301 for old slugs. |
| `apps/web/app/blog/page.tsx` | REQ-7 /blog: published posts for the visitor's site, newest first, 12 per page, tag filter; server-rendered. |
| `apps/web/app/blog/rss.xml/route.ts` | REQ-7 RSS 2.0 feed of published, indexable posts for the visitor's site (?region= switches). |
| `apps/web/app/robots.ts` | /robots.txt: public pages open to crawlers; admin, API and signed-in areas closed; points to the sitemap. |
| `apps/web/app/sitemap.ts` | /sitemap.xml: home, pricing, blog and every published, indexable post (both sites); follows publish/unpublish on the next request. |
| `apps/web/components/blog/Article.tsx` | REQ-7 article body (H1, date, read time, tag, cover, sanitised HTML) with the automatic footer: CTA card and "Not investment advice." |
| `apps/web/components/blog/BlogTrack.tsx` | REQ-7 article events: blog_view once per page view and blog_cta_click on "Analyse my trades" (anonymous, allow-listed by the API). |
| `apps/web/components/blog/PostCard.tsx` | REQ-7 article card (tag, read time, title, excerpt, "Read article →") used on /blog and in the landing preview. |
| `apps/web/lib/blog.ts` | REQ-7 blog data for server components: which site (India/Global) the visitor sees, public posts from the API, image URLs, dates in IST. |

### Desk

| File | What it does |
|---|---|
| `apps/api/src/lib/desk-access.ts` | Who may use the Desk's personal parts: watch-outs need an open plan window and at least one live report (owner decision, 25 Nov 2026); the trade plan, rules and Trade Check only the plan (1 Dec 2026); the calculator, events and headlines don't need either. |
| `apps/api/src/lib/desk-sync.ts` | Desk feeds on API timers: headlines every 5 min (dedupe, 7-day retention), events every 30 min 06:00–22:00 IST (manual rows never overwritten, history kept), generated open/close/holiday/expiry rows, the 07:40 copy of expiries and lot sizes from Market IQ, the 07:35 calendar check (admin alert once a day). |
| `apps/api/src/lib/trade-check-data.ts` | Reads what Trade Check needs for one trader and day: the active profile (shown habits, usual sizes, instruments traded), their active rules, upcoming expiries, lot sizes, charge rates and brokerage, the day's journal (trades not in the plan), the risk per trade and today's loss limit; returned as the same JSON the browser gets (GET /desk/context), so the browser and the API run check() on identical inputs. |
| `packages/shared/src/desk/charges.ts` | Desk calculator (spec v1.0 B2): brokerage, STT/CTT, exchange charges, SEBI fee, stamp duty, GST, breakeven and net P&L (charges only, and with the trader's slippage), and position size from a risk budget; pure, shared by the browser and the API. |
| `packages/shared/src/desk/session.ts` | Desk session state (spec B2.7): pre-open / open / closed / holiday for a segment from the market calendar row of the day, in IST; plus the header date line. |
| `packages/shared/src/features/build.ts` | Trade Check features (architecture doc §4): one pure function describes a stored trade and, later, a typed plan line in the same words (underlying, instrument, side, expiry kind, days to expiry, weekday, time of day, size vs usual, place in the day, losses before it, premium), so history and plans can be matched. |
| `packages/shared/src/plan/actuals.ts` | Trade Check phase 3 (doc §8.6–8.7): a plan line's outcome (taken or not, result; a tradebook match wins over what the trader typed), matching a tradebook's trades to the day's lines by instrument, date and side, and the day's plan-vs-actual score (planned, taken, off-plan, on-plan and off-plan P&L, rules kept). |
| `packages/shared/src/plan/check.ts` | Trade Check matcher + rules engine (architecture doc §8): check(line, context) describes a parsed plan line with the same features as the trader's history, matches it to their shown weak/strong habits (at most 2) and to every one of their own rules it breaks, and returns the doc's JSON contract; the same pure function runs in the browser (instant preview) and in the API (stored with check_version). |
| `packages/shared/src/plan/desk-checkup.ts` | Trade Check feeding the report (doc §8.7): the Desk's plan-vs-actual days summed for a report's period (Progress tab), and two 30-day plan rules a statement can't show, "Write the day's plan before the market opens" and "Don't take a trade you didn't plan yourself", scored from the Desk when it was used enough. |
| `packages/shared/src/plan/parse.ts` | Trade Check plan lines (architecture doc §8): validateLine() for the Desk's form (dropdowns and number boxes: instrument, type, strike, expiry, side, entry, stop-loss, target, lots or qty, time, note) and parseLine() for a typed line ("NIFTY 24300 CE buy 120, SL 90, target 170, 1 lot"); both give the same ParsedLine, with field errors to fix, never guesses. |
| `packages/shared/src/plan/suggest.ts` | "Suggested from your trades" (owner decision, 25 Nov): rules the trader may accept or ignore, from their weak habits (no_segment), from the 30-day plan rules a machine can check (stop after a loss, daily loss limit, an instrument to leave out, trades a day) and from their Desk settings; never one already accepted or dismissed. |
| `packages/shared/src/plan/templates.ts` | The only wording Trade Check uses (architecture doc §8): how a segment is described ("NIFTY option buys on expiry day"), the history chip / watch-out lines with sample size and period, "(older data)", empty and upload states, and the advice-wording check the tests run on every output. |
| `packages/shared/src/plan/watchouts.ts` | Desk watch-outs from the trader's latest report (owner decision, 30 Nov 2026): the strongest behavioural traits (name + what the report found), the costliest cluster pattern and a winning one, and one strength, in the report's own words, so the Desk says what the report says. |
| `packages/shared/src/profile/build.ts` | Trade Check pattern profile (architecture doc §6): segments of the trader's own trades (single features, pairs, named triples), minimum evidence, 90% Wilson win-rate range, seeded bootstrap of the average, shrinkage, recency weighting, weak/strong verdicts and the ranking score; explainable, no model. |
| `packages/shared/src/profile/source.ts` | From a trader's live reports to a Trade Check profile: main currency, a trade in several reports counted once (same rule as Lifetime), the day's entry order and losses before each entry, the usual size per underlying, features for every trade, then buildProfile. |
| `packages/shared/src/providers/events.ts` | Scheduled-events provider interface for the Desk, impact mapping (provider importance -> HIGH/MED/LOW), the generator of market-open/close, holiday and expiry rows from the market and expiry calendars, and a fake provider with clearly marked sample events. |
| `packages/shared/src/providers/news.ts` | Headlines provider interface for the Desk, the cleaner that keeps only title, source, link, time and category (never a body), the title key for the 6-hour dedupe, and a fake provider with clearly marked sample items. |
| `packages/shared/src/providers/pib.ts` | Desk headlines from the Press Information Bureau (PIB, Government of India) releases RSS (owner decision, 1 Dec 2026): an honest fetch (no browser disguise), a small RSS reader (title + link), English titles only, a market-relevant keyword filter, the source "PIB, Government of India", and the first time we saw a release as its time (the feed has no dates). |

### Docs

| File | What it does |
|---|---|
| `apps/web/app/manual/page.tsx` | User manual (public): every feature, what it tells you and how to use it; the India or Global edition by the visitor's site (?region=in\|global switches). |
| `apps/web/lib/manual.ts` | Reads the user manual for a site (docs/manual/manual-india.html or manual-global.html, generated by docs/manual/build.py and bundled into the image via outputFileTracingIncludes). |

### Docs · @what Styles for the user manual page (/manual), scoped to .mn and built on the site's tokens (globals.css).

| File | What it does |
|---|---|
| `apps/web/app/manual.css` | Styles for the user manual page (/manual), scoped to .mn and built on the site's tokens (globals.css). |

### Launch

| File | What it does |
|---|---|
| `apps/api/src/routes/interest.ts` | POST /interest ("I'm interested" while login/payments are coming soon; optional email with consent) and the owner-only email list GET /admin/interest/emails.csv (audited). |
| `apps/web/components/launch/InterestButton.tsx` | "I'm interested" while login or payments are coming soon: one tap is counted (once per browser), then an optional email with a consent tick to be told when it opens. |

### Legal

| File | What it does |
|---|---|
| `apps/web/app/privacy/page.tsx` | Privacy Policy page (public): renders docs/legal/PRIVACY_POLICY.md; shows a draft notice while the text is under legal review. |
| `apps/web/app/terms/page.tsx` | Terms of Service page (public): renders docs/legal/TERMS_OF_SERVICE.md; shows a draft notice while the text is under legal review. |
| `apps/web/lib/legal.ts` | Reads a legal text from docs/legal (bundled into the image via outputFileTracingIncludes) and renders it to safe HTML. |

### Privacy

| File | What it does |
|---|---|
| `apps/web/app/research/consent/page.tsx` | The link in the "Request reports" email: the exact research consent wording with Yes / No thanks; works without signing in; never indexed. |
| `apps/web/components/privacy/ConsentChoice.tsx` | Research consent from the email link: shows the exact wording, records Yes / No thanks once, then a thank-you; expired / answered / invalid states. |

<!-- FILES:END -->
