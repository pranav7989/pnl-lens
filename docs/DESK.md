<!--
@file  docs/DESK.md
@area  Docs
@what  Desk (spec v1.0, web P0): what it is, the rules it keeps (no advice, no live prices, news only), owner decisions of 25 Nov 2026, the calculator formulas and golden example, reference data and how to change rates, events and headlines (providers, timers, admin), Trade Check (profile and watch-outs), access, and what is built in each PR.
-->
# Desk

The pre-market screen at `/desk`. The full version shows watch-outs from the trader's own trades, today's scheduled events, overnight headlines, a typed trade plan with Trade Check, and a charges / breakeven / position-size calculator.
Spec: *PnL Lens Desk, functional and technical spec v1.0* (25 Nov 2026), web (desktop) P0 only.

## Rules (spec R1–R5)
- **No advice.** Nothing on the Desk says buy, sell, avoid or names a target. Notes describe the trader's own history.
- **News only.** Headlines carry the title, source, time, link and category, never a body or a view.
- **No live prices.** The trader types every price. The Market page (docs/MARKET_IQ.md) is separate and untouched.
- **Privacy (DPDP).** Desk rows belong to the user: they are in "Export my data" and removed when the account is closed.
- **Expiry by calendar.** Expiries come from the expiry calendar, never from weekday names.

Every Desk view ends with: *Headlines and scheduled events only. Prices are entered by you. Not investment advice.*

## Owner decisions (25 Nov 2026)
- **Calculator:** shows both:
  - **charges only** (as in the mock: 1.11 points, ₹3,177.64);
  - **with your slippage**, when the trader types or saves one (2.71 points, ₹3,073.64).
- **Navigation:** "Desk" is the first link. The other links are unchanged. Visitors get "Desk" next to "User manual".
- **Headlines:** built behind a `NewsProvider` interface (PR 2); since 1 Dec 2026 the source is PIB (see "Headlines from PIB").
- **Trade Check:** built from the owner's architecture document (PR 3).
- **Access:**
  - the calculator is free, including for visitors;
  - events and headlines are for signed-in users;
  - the trade plan, rules, checklist, today's loss limit and Trade Check need an active plan (owner decision, 1 Dec 2026: a report is not needed; without one, lines get no history checks and say "Upload a tradebook to see how lines like this went for you.");
  - the watch-outs need an active plan and at least one report.
  - The Desk never uses report credits.

## Calculator (`packages/shared/src/desk/charges.ts`)
The same pure function runs in the browser on every keystroke and on the server (`POST /desk/calc`). Rates are fractions and come from the database, never from code.

| Charge | Formula |
|---|---|
| Turnover | (buy + sell) × qty |
| Brokerage | per order: flat, or min(pct × order value, cap) |
| STT / CTT | stt_buy × buy value + stt_sell × sell value, rounded to the rupee when `stt_round_rupee` |
| Exchange txn | exch_txn × turnover |
| SEBI fee | sebi_per_crore ÷ 1e7 × turnover |
| IPFT | ipft_per_crore ÷ 1e7 × turnover (0 unless set) |
| Stamp duty | stamp_buy × buy value |
| GST | gst × (brokerage + exchange txn + SEBI + IPFT) |
| Points to breakeven | total ÷ qty (with slippage: (total + slippage × qty) ÷ qty) |
| Net P&L | (sell − buy) × qty − total (with slippage: − slippage × qty) |
| Position size | largest qty (whole lots for F&O) with \|entry − SL\| × qty + round-trip charges + slippage ≤ risk per trade; less than one lot shows "Your risk rule allows less than 1 lot at this stop-loss" |

**Golden example (spec B2.6), tested to the paisa** in shared, API and the browser:

- Inputs: NSE options, buy 120, sell 170, qty 65, ₹20 per order.
- Charges:

  | Turnover | Brokerage | STT | Exch | GST | SEBI | Stamp | Total |
  |---|---|---|---|---|---|---|---|
  | ₹18,850.00 | ₹40.00 | ₹17.00 | ₹6.70 | ₹8.41 | ₹0.02 | ₹0.23 | ₹72.36 |

- Results:
  - charges only: 1.11 points and ₹3,177.64;
  - with slippage 1.6: ₹104.00, which gives 2.71 points and ₹3,073.64;
  - position size at risk ₹3,000 and stop-loss 90: 65 (1 lot), loss at the stop-loss ≈ ₹2,012.

## Reference data (migration 0033)
| Table | What |
|---|---|
| `charge_rates` | One rate set per segment, exchange and `effective_from`. The set used is the newest on or before the trade date. Seeded with 1 Apr 2026 for every segment and exchange, plus the F&O STT from 1 Oct 2024. |
| `brokerage_plans` | Seeded with "Discount broker": ₹20 per order for options; 0.03% capped at ₹20 for intraday, futures, currency and commodity futures; ₹0 for delivery. One default per segment. |
| `market_calendar` | Weekdays from 1 Jan 2026 to 31 Mar 2027, by segment and exchange: equity 09:00 / 09:15 / 15:30, currency 09:00–17:00, MCX 09:00–23:30 (23:55 Nov–Mar). The 2026 NSE holidays are marked. |
| `expiry_calendar`, `instrument_master` | Filled daily from Market IQ (see Events and headlines). |
| `desk_settings` | Per trader: risk per trade, max daily loss, max trades a day, brokerage plan, default exchange, average slippage, adherence target. In the data export; cleared on account deletion. |

**When SEBI, an exchange or the government changes a charge:** an owner or admin adds a new rate set from the date it applies (`POST /admin/charge-rates`). Old sets are never edited, so past dates still compute as they did. Holidays for 2027 go in with `POST /admin/market-calendar` once NSE publishes them. Every change is written to `audit_log`.

## Events and headlines (PR 2, migration 0034)
The cards for signed-in traders:
- **Scheduled events:** today's events in time order, each with a HIGH / MED / EXPIRY tag, and a timeline of the session (09:15–15:30) with a "now" marker.
- **Overnight headlines:** up to 6 headlines since the last NSE close, newest first, with the badge "News only · no views". Links open in a new tab. When the feed has not succeeded for 15 minutes the card says "Headlines unavailable · last updated hh:mm".

The browser refreshes both cards every 60 s (`GET /desk/today`, cached 60 s in the API).

| Source | How |
|---|---|
| Headlines | `NewsProvider` (`packages/shared/src/providers/news.ts`). Only the title, source, link, time and category are kept (`cleanHeadline`); there is no body column. A headline is stored once per link, and once per title within 6 hours (`title_key`, any script). Headlines are deleted after 7 days. |
| Events from a provider | `EventsProvider` (`providers/events.ts`); the provider's importance maps to HIGH / MED / LOW (`impactFrom`). Events are upserted by source id. An event the provider stops sending is hidden; if it comes back, it is shown again. |
| Generated rows | Market open / close, or the holiday, from `market_calendar`; expiries from `expiry_calendar` (never weekday names, so the Sept 2025 Thursday → Tuesday change follows the data). |
| Expiries and lot sizes | Copied daily at 07:40 from Market IQ (`/internal/instruments/fno`). Upcoming expiries are replaced and past ones kept. A lot-size change opens a new `instrument_master` row (`valid_from` / `valid_to`). An empty answer changes nothing. |
| Manual events | Admin console → **Desk** (owner/admin): add an event, or hide / show one. An edited or hidden event becomes *manual*, and providers never overwrite it. Every change is written to `desk_event_history` and `audit_log`. |

**Providers:**
- `NEWS_PROVIDER` / `EVENTS_PROVIDER` = `off` (production default) or `fake` (development: items titled "Sample headline:" / "Sample event:" on example.com links).
- The real headline provider is added once the owner sends its name, docs and key. It needs one new class that implements `NewsProvider`.

**Timers** (API, `apps/api/src/lib/desk-sync.ts`, `DESK_SYNC=off` stops them):
- headlines every 5 minutes;
- events and generated rows every 30 minutes from 06:00 to 22:00 IST;
- the calendar check from 07:35;
- the expiry copy from 07:40.

**Calendar check:** it looks for:
- a missing NSE equity day in the next 2 weeks;
- a calendar that ends within 30 days;
- a segment without charge rates;
- no Nifty expiry in the next 10 days (when Market IQ is connected).

Any problem raises one error event a day in the admin **Errors** tab. Each job's last success, count and error are listed in the **Desk** tab, which also has **Run now** buttons.

## Trade Check: profile and watch-outs (PR 3, migration 0035)
Built from the owner's architecture doc ("Trade Check: personalised trade plans from each trader's own P&L", 24 Nov 2026), phase 1.

1. **Features** (`packages/shared/src/features/build.ts`): one pure function describes a stored trade, and in PR 4 a typed plan line, in the same words:
   - underlying, instrument, call/put, opening side;
   - weekly/monthly, days to expiry (0 / 1 / 2–4 / 5+), weekday;
   - time of day (before 11:00 / 11:00–13:00 / from 13:00);
   - size vs the usual quantity (≤1× / 1–2× / >2×);
   - place in the day, losses before it in the day;
   - premium band (<₹50 / ₹50–150 / >₹150).

   A feature the data can't give is left out (statements have no side, dates or times), and the card says "Upload a tradebook to unlock time-of-day checks."
2. **Profile** (`packages/shared/src/profile/build.ts`):
   - **Segments:** every single feature, every pair, and 6 named triples.
   - **Shown:** only with **8 trades on 4 different days**.
   - **Statistics:** Wilson 90% win-rate range, seeded bootstrap of the average, shrinkage (k = 10) towards the trader's own average, recency weights with a 90-day half-life **counted back from the trader's newest trade** (so an old statement still shows its habits, and newer better trades fade an old warning).
   - **Weak:** the win-rate top is under the overall rate − 10 points, or the shrunk average is below 0 and the segment is in the bottom 20% by total.
   - **Strong:** the win-rate bottom is over the overall rate + 5 points, and the shrunk average is above 0.
3. **Rebuild** (worker `profile.rebuild`, queue `profiles`):
   - **When:** the API asks for one whenever a report is saved, gets files, or is deleted. A nightly catch-up (02:30 IST and at start-up) covers anything missed.
   - **Input:** the trades of all live reports in the trader's main currency, read through `profile_source_trades()`. A trade in two reports counts once.
   - **Versioning:** a new version is written and switched in one transaction. Two versions are kept.
4. **Watch-outs** (`GET /desk/profile`; needs an active plan and a live report; since PR 8 they come from the latest report, see below):
   - up to 3 lines, weak habits first and one strength when there is one;
   - the same habit is never shown twice (narrower/broader segments, or the very same trades);
   - every line states its sample and period, e.g. "Your history: option buys on expiry day · 12 expiries · 3 profitable · −₹18,420 (Apr–Sep 2026)";
   - "(older data)" when the newest trade is over 60 days old;
   - the card header: "Checked against your trades up to …".

**Deviations from the doc, written down in the code:**
- **Size** uses the trader's median quantity, because there is no lot-size history before Nov 2026.
- **Time buckets** break on whole hours, because stored trades have the hour only.
- **"After losses"** uses the day's earlier entries, because exit times aren't stored.
- **Statements without dates** use the contract expiry as the day.
- **Recency** counts back from the newest trade, not from today. Weighting from today would hide every habit of an older statement; the doc's "(older data)" rule shows such profiles are still meant to be shown.
- Built in the worker from Postgres. A Redis cache can follow if PR 4's checks need it.

**Wording:** all text comes from `packages/shared/src/plan/templates.ts`. A test scans every template and rendered line for advice phrasing. A lawyer should confirm the wording before launch.

## Trade Check: the trade plan (PR 4, migration 0036)
Doc phase 2: the "Trade plan for the day" card for traders with an active plan (since 1 Dec 2026 a report is not needed).

1. **Write a line**, e.g. `NIFTY 24300 CE buy 120, SL 90, target 170, 1 lot`.
   - The parser (`plan/parse.ts`) uses a strict grammar: underlying, strike, CE / PE / FUT, buy / sell, entry, SL, target, lots or qty, and an optional time. Side-first lines, `24300CE`, `sl:90`, `1lot` and `at 10:30` are read too.
   - Anything unclear is shown under the input as a field to fix, and the line can't be added.
2. **Checked as you type**, 300 ms after the last key, by `check()` (`plan/check.ts`) in the browser. On save, the API runs the **same function on the same context** and stores `check_result` with `check_version` 1.0. A test proves the browser and the API give identical results.
3. **Chips:**
   - **✕** every rule the line breaks;
   - **!** / **✓** at most 2 of the trader's own habits that match (weak first);
   - **info**, e.g. "Add a stop-loss to check your daily loss limit".
   - With no profile, the one line "Upload a tradebook to see how lines like this went for you."
   - For an instrument never traded, a history chip adds "across all the instruments you traded".
4. **What the line is checked as:**
   - **Features:** the same function as the trader's stored trades. The contract is the nearest expiry in the expiry calendar (futures: the nearest monthly), the quantity is lots × the current lot size, and "place in the day" is the line's place in today's plan.
   - **Loss at stop-loss:** |entry − SL| × quantity plus the round trip's charges, as in the calculator.
5. **Decide:**
   - Edit line, Remove, or **Keep anyway, which needs a one-line reason**.
   - Each choice is stored on the line and in `insight_events`.
   - The whole day is checked again after every change, because a line's checks depend on the lines before it.
6. **Rules** (v1 kinds: `max_trades_day`, `max_daily_loss`, `stop_after_losses`, `max_lots` (lots or × usual), `no_segment`, `time_window`):
   - **Suggested from your trades** (`plan/suggest.ts`):
     - the strongest weak habits, as "No …";
     - the 30-day plan rules a machine can check (`re-entry` → stop after 1 loss; `daily-limit` → daily loss limit, with the amount from settings or typed; `avoid-worst` → no trades in that instrument; `overtrade` → weekly target ÷ 5 trades a day);
     - the limits in Desk settings.
   - Accept or Ignore. Either way the suggestion is never offered again.
7. **Pre-trade checklist:** 4 items, saved per day.

**Speed:**
- `check()` takes about 1 ms in the browser.
- Saving a checked line (parse, re-check the day, store) has a p95 under 150 ms in the API test.
- The doc's 1,000-trader load target is left for the VM load run (docs/LOAD_TEST.md).

## Trade Check: actuals and plan vs actual (PR 5, migration 0037)
Doc phase 3. The owner decided (25 Nov) that actuals are entered **on the Desk** and that the scores show as **Desk tiles**; the report's Progress tab and the 30-day check-up follow in a later PR.

1. **Taken or not:** each plan line has **Taken** (with the result in ₹) or **Not taken**. This is the doc's "Journal" for the day. The report's Journal tab (notes on past trades) is unchanged.
2. **Trades not in the plan:** a short list in the same card. Type the trade (instrument and buy/sell are enough) and its result.
3. **From the tradebook:** after the next upload, the worker (job `profile.rebuild`, `apps/worker/src/actuals.ts`) matches the day's lines to its trades by **instrument (and strike), date and opening side** (`plan/actuals.ts`).
   - Each trade goes to one line: first one per line in plan order, then further fills of the same instrument join the first line that matched.
   - A match **wins over a typed result**, and the line shows "from your tradebook".
   - Trades of a planned day that match no line are that day's off-plan trades.
   - If the report is deleted, the matches are cleared and the day is scored again from what the trader typed.
4. **Plan vs actual** (`plan_day_scores`, recomputed on every change):
   - planned, taken (not taken / not marked), not in the plan;
   - on-plan P&L, off-plan P&L;
   - rules kept: taken lines whose check showed no rule break.

   The tile header says "So far today" before 15:30 and "Today" after. A "Last 30 days" line sums the days.
5. **Rules that need the day so far** now work:
   - **"Stop for the day after N losses"** counts the earlier lines taken at a loss plus the journal losses logged before the line;
   - **"No more than N trades a day"** also counts the trades not in the plan.

   As before, the browser and the API check on exactly the same inputs.

## Trade Check in the report (PR 6)
Plan vs actual also reaches the report, as the doc asks ("feeds the 30-day plan check-up and the Progress tab"); `plan/desk-checkup.ts`.
- **Progress tab → "Your plan vs actual":**
  - the Desk days inside the statement's period (`m.from`–`m.to`), with tiles (lines planned, taken, not in the plan, on-plan and off-plan P&L, rules kept) and the last 10 days;
  - how many days were matched to the tradebook;
  - shown only when the Desk was used in that period.
- **30-day plan check-up:** two rules a statement can't show are scored from the Desk once it was used on **5 or more days** since the plan:
  - "Write the day's plan before the market opens": days with a Desk plan out of the NSE trading days since the plan (market calendar, else weekdays), met at **80%**;
  - "Don't take a trade you didn't plan yourself": trades logged as not in the plan, met at **none**.

  They are marked "from your Desk", and the met/measured count includes them.

## The trade plan form, today's loss limit and watch-outs from the report (PR 8, migration 0038)
After testing, the owner asked (30 Nov) for a form instead of a typed line, a clear table, a "no plan" message, risk per trade checked only with a stop-loss, and a daily loss limit set per day. The owner also chose that watch-outs show the report's own traits and clusters.

- **Form** (`components/desk/plan/PlanForm.tsx`):
  - instrument (searchable list: the indices, then the instruments the trader traded, or any symbol);
  - type (call / put / future / equity; an index starts as a call);
  - strike; buy / sell;
  - entry, stop-loss, target; qty (the trader's own number; the lot size is shown); an optional time and note.
  - Since 3 Dec 2026 (owner) there is no expiry or lots box: options and futures are checked against the nearest open expiry, which the preview shows. The API still takes `lots` and `expiry` from older clients and typed lines.
  - `validateLine()` (shared with the API) checks the fields and shows errors under each one.
  - A live preview shows qty, the nearest expiry, risk at SL, reward at target, R:R and the chips.

  The same form, shorter, logs a trade not in the plan.
- **Table** (`PlanTable.tsx`):
  - columns: # · instrument (with the expiry) · side · entry · SL · target · qty · risk at SL · R:R · checks (✕ / ! / ✓ counts; the row opens to show them) · status · ⋯ (Edit, Mark taken, Mark not taken, Keep anyway, Remove);
  - footer: trades planned, and the planned loss at SL against today's limit;
  - when there is no plan: **"No trade plan added for today."** It also appears as a banner on a trading day from 09:00 IST.
- **Day bar** (`DayLimit.tsx`):
  - **today's loss limit**, pre-filled with the **sum of the planned trades' losses at their stop-losses** (charges included) for the trader to **Confirm**, or typed, or "Use my usual ₹X". It is saved for the day (`trade_plans.daily_loss_limit`, `limit_source`, `limit_set_at`);
  - risk per trade (Desk settings);
  - a meter of planned loss against the limit.
- **Checks** (`plan/check.ts`):
  - **risk per trade** flags a trade whose loss at SL is over it, **only when at least one trade of the day has a stop-loss**. Until then the table says "Add a stop-loss to at least one trade to check your risk per trade.";
  - **today's limit** flags the running planned loss over it, and replaces the standing daily-loss rule for that day so the same limit is never shown twice.
- **Watch-outs** (`plan/watchouts.ts`, `GET /desk/profile`): from the trader's **latest live report**, in its own words:
  - the 2 strongest behavioural traits;
  - the costliest cluster pattern (and a winning one when the report has one);
  - one "What's working" strength;
  - a link to the report.

  The Trade Check profile still powers the checks on each trade.

## Headlines from PIB (PR 9, owner decision 1 Dec 2026)
The owner chose **only the Press Information Bureau (PIB, Government of India)** for the "Overnight headlines" card: free, official, Indian. Paid news APIs were compared (Mediastack $24.99/mo, Marketaux $29, GNews €49.99, NewsData $199.99) and not used.

- **Terms:** PIB's copyright policy says material "may be reproduced free of charge … no need for any prior approval", provided it is **reproduced accurately**, not used in a misleading or derogatory context, and **the source is prominently acknowledged**; third-party material is excluded.
  - We show only the release title, **"PIB, Government of India"**, the time and a link to the release on pib.gov.in.
  - The card's badge reads "News only · no views · Source: PIB, Government of India".
  - The feed's own "All rights reserved" line is boilerplate; the copyright policy is the grant. A lawyer item is on the go-live list.
- **Access (open item):** PIB's CDN answered **403 "Access Denied"** to an honest program request on 1 Dec 2026; only a browser-looking request got the feed.
  - **We do not disguise our server.** The provider sends `User-Agent: PnLLens/1.0 (+https://pnllens.com; desk headlines)`.
  - After a 403 the job waits **30 minutes** (not 5) and the admin Desk tab shows "PIB refused access (HTTP 403); waiting for PIB to allow our server".
  - **Owner action:** ask PIB to allow-list us (go-live A12).
- **Feed** (`https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3`, overridable with `PIB_RSS_URL`):
  - each item has only a title and a link (`PressReleaseIframePage.aspx?PRID=…`), with **no date**;
  - the stored link is the release page `PressReleasePage.aspx?PRID=…`, so one release appears once;
  - the time shown is **when we first saw the release** (polled every 5 minutes; the store keeps the first time).
- **English only:** the "English" address returned **Hindi** titles in testing. Items whose titles are mostly Devanagari or Urdu are skipped, so the card stays empty rather than mixing languages. PIB should confirm the stable English feed.
- **Market filter** (`PIB_MARKET_TERMS` in `packages/shared/src/providers/pib.ts`): only releases whose titles mention:
  - RBI, SEBI, monetary policy;
  - the Finance Ministry, the Budget, GST and taxes;
  - inflation / CPI / WPI / IIP / GDP / PMI and jobs data;
  - trade and FDI; crude, fuel and gold;
  - banking, insurance, pensions, IFSC;
  - disinvestment / PSUs / IPOs / exchanges;
  - corporate affairs / IBC / CCI.

  Everything else (culture, census, …) is left out.

## Build (web P0)
| PR | Contents | State |
|---|---|---|
| 1 | Reference data, calculator, settings, admin endpoints, `/desk` page with the session line and the calculator card, nav link, disclaimer | built |
| 2 | Events and headlines: providers with fakes, API timers, expiry and lot sizes from Market IQ, admin Desk tab, `GET /desk/today` | built |
| 3 | Trade Check phase 1: features, profile builder and rebuild job, watch-outs card | built |
| 4 | Trade Check phase 2: typed plan lines, parser, `check()` in browser + API, rules (incl. suggested from your trades), chips, decision log, checklist | built |
| 5 | Trade Check phase 3: taken / not taken with results, trades not in the plan, tradebook auto-match, plan vs actual tiles | built |
| 6 | Plan vs actual in the report's Progress tab; the 30-day check-up scores "written plan" and "no unplanned trades" from the Desk | built |
| 7 | User manual: "The Desk" section (both editions), plan vs actual and the Desk-scored check-up rules in the Progress section, glossary and FAQ | built |
| 8 | The plan as a form and a table, today's loss limit (sum of stop-losses to confirm), risk per trade with an SL, "No trade plan added for today.", watch-outs from the report | built |
| 9 | Headlines from PIB (honest fetch, English and market filter, first-seen time, source shown, 30-minute back-off on a refusal) | built; waits for PIB to allow our server |
| later | Doc phase 4 (voice, cohort opt-in 50+), phase 5 (learn) | |

Tests:
- `packages/shared/test/desk-charges.test.ts`;
- `apps/api/test/desk.test.ts`;
- `packages/shared/test/desk-providers.test.ts`, `packages/shared/test/trade-check-profile.test.ts`;
- `apps/worker/test/profile.test.ts`, `apps/api/test/desk-profile.test.ts`;
- `packages/shared/test/trade-check-lines.test.ts`, `packages/shared/test/trade-check-actuals.test.ts`, `apps/api/test/trade-check.test.ts`, `apps/worker/test/actuals.test.ts`;
- `apps/api/test/desk-feeds.test.ts`;
- `packages/db/test/db/desk.test.ts`;
- `services/market-iq/tests/test_instruments.py` (the expiry reference);
- `tests/e2e-web/desk.spec.ts`.
