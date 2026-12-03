/**
 * @file  tests/e2e-web/desk.spec.ts
 * @area  Tests
 * @what  Desk: a visitor sees the calculator with the spec B2.6 golden numbers (charges only and with slippage), segments and exchanges switch, the disclaimer is shown; a signed-in trader saves risk and slippage, sees today's events (timeline, tags) and overnight headlines (new tab, unavailable state); an admin adds and hides an event in the console; watch-outs go from "needs a plan" to "upload a statement" to the worker-built profile of a real tradebook; the trade plan form (dropdowns and boxes, field errors, the table, risk per trade only with an SL, today's loss limit pre-filled with the sum of stop-losses, row actions, edit, trades not in the plan, the tiles, the checklist); the report's Progress tab shows the Desk's plan vs actual for its period.
 */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { signIn, sql, givePlan, FIX } from './helpers';

test.describe.configure({ mode: 'serial' });

test('visitor: golden example, segments, exchanges, disclaimer', async ({ page }) => {
  await page.goto('/desk');
  const d = page.locator('[data-desk]');
  await expect(d.getByRole('heading', { name: 'Desk' })).toBeVisible();
  await expect(d.locator('[data-desk-session]')).toContainText(/IST$/);
  // defaults are the spec example: options NSE, 120 → 170, qty 65
  const charges = d.locator('[data-desk-charges]');
  await expect(charges).toContainText('₹18,850.00');
  await expect(charges.locator('.desk-total')).toContainText('₹72.36');
  await expect(d.locator('[data-desk-breakeven] > b')).toHaveText('1.11');
  await expect(d.locator('[data-desk-net] > b')).toHaveText('₹3,177.64');
  await expect(d.locator('[data-desk-size] > b')).toHaveText('65');
  await page.fill('#d-slip', '1.6');
  await expect(d.locator('[data-desk-breakeven]')).toContainText('With your slippage: 2.71');
  await expect(d.locator('[data-desk-net]')).toContainText('₹3,073.64');
  await page.fill('#d-risk', '2000');
  await page.fill('#d-sl', '70');
  await expect(d.locator('[data-desk-size]')).toContainText('Your risk rule allows less than 1 lot at this stop-loss');

  await d.getByRole('tab', { name: 'Commodity fut' }).click();
  await expect(d.getByRole('radio', { name: 'MCX' })).toBeVisible();
  await expect(charges).toContainText('CTT');
  await d.getByRole('tab', { name: 'Delivery' }).click();
  await expect(d.getByRole('radio', { name: 'BSE' })).toBeVisible();
  await expect(d.locator('#d-lot')).toHaveCount(0);
  await expect(d.locator('[data-desk-guest]')).toContainText('Sign in to see today');
  await expect(d.locator('[data-desk-events]')).toHaveCount(0);
  await expect(d.locator('[data-desk-disclaimer]')).toHaveText('Headlines and scheduled events only. Prices are entered by you. Not investment advice.');
});

test('signed in: Desk is the first link; risk and slippage are saved per trader', async ({ page }) => {
  await signIn(page, `desk-${Date.now()}@e2e.local`, '/desk');
  await expect(page.locator('.app-nav a').first()).toHaveText('Desk');
  await page.fill('#d-risk', '4500');
  await page.fill('#d-slip', '0.8');
  await page.getByRole('button', { name: 'Save risk and slippage as my defaults' }).click();
  await expect(page.locator('.desk-save [role=status]')).toHaveText('Saved');
  await page.reload();
  await expect(page.locator('#d-risk')).toHaveValue('4500');
  await expect(page.locator('#d-slip')).toHaveValue('0.8');
});

const IST_DAY = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

test('signed in: today\'s events and overnight headlines', async ({ page }) => {
  const day = IST_DAY();
  sql(`delete from desk_events where source in ('e2e', 'manual'); delete from desk_headlines;
       insert into desk_events (day, at, title, impact, category, source, source_id) values
         ('${day}', '10:00', 'E2E policy decision', 'high', 'policy', 'e2e', 'p1'),
         ('${day}', '15:30', 'E2E Nifty weekly expiry', 'expiry', 'expiry', 'e2e', 'p2'),
         ('${day}', '12:00', 'E2E hidden event', 'medium', 'macro', 'e2e', 'p3');
       update desk_events set hidden = true where source_id = 'p3';
       insert into desk_headlines (provider, title, title_key, source, url, published_at) values
         ('fake', 'E2E headline one', 'e2e headline one', 'Sample wire', 'https://example.com/e2e/1', now() - interval '2 minutes');
       insert into desk_feed_status (feed, provider, last_ok_at) values ('headlines', 'fake', now())
         on conflict (feed) do update set last_ok_at = now(), last_error = null;`);
  await signIn(page, `desk-today-${Date.now()}@e2e.local`, '/desk');
  const ev = page.locator('[data-desk-events]');
  await expect(ev.locator('li')).toContainText(['E2E policy decision', 'E2E Nifty weekly expiry']);
  await expect(ev).not.toContainText('E2E hidden event');
  await expect(ev.locator('li', { hasText: 'E2E policy decision' }).locator('.desk-tag')).toHaveText('HIGH');
  await expect(ev.locator('li', { hasText: 'Nifty weekly' }).locator('.desk-tag')).toHaveText('EXPIRY');
  await expect(ev.locator('[data-desk-timeline]')).toBeVisible();
  const hl = page.locator('[data-desk-headlines]');
  await expect(hl).toContainText('News only · no views');
  const link = hl.getByRole('link', { name: 'E2E headline one' });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  sql(`update desk_feed_status set last_ok_at = now() - interval '1 hour' where feed = 'headlines'; delete from desk_headlines;`);
  await page.reload();
  await expect(page.locator('[data-desk-headlines-down]')).toContainText(/Headlines unavailable · last updated \d{2}:\d{2}/);
});

test('admin: add an event in the console, it shows on the Desk; hide it again', async ({ page }) => {
  const email = `desk-admin-${Date.now()}@e2e.local`;
  await signIn(page, email, '/desk');
  sql(`update users set role = 'admin' where email = '${email}'`);
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Desk' }).click();
  await expect(page.locator('[data-desk-admin]')).toBeVisible();
  await page.getByLabel('Time (IST)').fill('11:00');
  await page.getByLabel('Title').fill('E2E budget speech');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Event added');
  await page.goto('/desk');
  await expect(page.locator('[data-desk-events]')).toContainText('E2E budget speech');
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Desk' }).click();
  await page.locator('tr', { hasText: 'E2E budget speech' }).getByRole('button', { name: 'Hide' }).click();
  await expect(page.locator('tr', { hasText: 'E2E budget speech (hidden)' })).toBeVisible();
  await page.goto('/desk');
  await expect(page.locator('[data-desk-events]')).not.toContainText('E2E budget speech');
});

test('watch-outs: plan, then a statement, then the report\'s traits and clusters', async ({ page }) => {
  test.setTimeout(240_000);
  const email = `desk-wo-${Date.now()}@e2e.local`;
  await signIn(page, email, '/desk');
  const wo = page.locator('[data-desk-watchouts]');
  await expect(wo.locator('[data-desk-wo-state="no_plan"]')).toContainText('come with an active plan');
  givePlan(email);
  await page.reload();
  await expect(wo.locator('[data-desk-wo-state="no_report"]')).toContainText('Upload a statement to see your watch-outs.');
  await page.goto('/upload');
  await page.setInputFiles('#file', path.join(FIX, 'zerodha_tradebook.csv'));
  await page.check('input[name=consent]');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await page.waitForURL(/\/report\//, { timeout: 90_000 });
  // the API asked the worker for a rebuild when the report was saved
  await expect.poll(async () => { await page.goto('/desk'); return wo.textContent({ timeout: 5_000 }).catch(() => null); }, { timeout: 120_000, intervals: [1000, 2000, 3000] })
    .toContain('Checked against your trades up to 26 Mar 2025');
  await expect(wo.getByRole('link', { name: 'update' })).toHaveAttribute('href', '/upload');
  await expect(wo.locator('.desk-wo-list li, p.muted').first()).toBeVisible();
  // from the report: its traits, its costliest cluster and a strength, in its own words, with a link to it
  await expect(wo.locator('.desk-wo-list li[data-kind="trait"]').first()).toContainText('Moving the goalposts');
  await expect(wo.locator('.desk-wo-list li[data-kind="cluster"]')).toContainText('Puts (PE) is the worst of the set');
  await expect(wo.locator('.desk-wo-list li[data-kind="strength"]')).toBeVisible();
  await expect(wo.locator('.rv-ph a[href^="/report/"]')).toBeVisible();
  await expect(wo).toContainText('From your own past trades, as in your report. Not a recommendation.');
});

test('trade plan with an active plan and no statement yet (owner decision, 1 Dec 2026)', async ({ page }) => {
  const email = `desk-noreport-${Date.now()}@e2e.local`;
  await signIn(page, email, '/desk');
  await expect(page.locator('[data-desk-plan]')).toHaveCount(0);                       // no plan: no trade plan
  givePlan(email);
  await page.reload();
  const card = page.locator('[data-desk-plan]');
  await expect(card).toHaveCount(1);
  await expect(card.locator('[data-no-plan]')).toContainText('No trade plan added for today.');
  await expect(page.locator('[data-desk-watchouts] [data-desk-wo-state="no_report"]')).toContainText('Upload a statement to see your watch-outs.');
  const form = card.locator('[data-plan-form="plan"]');
  await page.fill('#plan-underlying', 'RELIANCE');
  await expect(page.locator('#plan-kind')).toHaveValue('EQ');                        // a stock starts as equity
  await form.getByRole('radio', { name: 'Buy' }).click();
  await page.fill('#plan-entry', '1400');
  await page.fill('#plan-sl', '1380');
  await page.fill('#plan-qty', '10');
  await form.getByRole('button', { name: 'Add trade' }).click();
  const rows = card.locator('[data-plan-table] tbody tr[data-line]');
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText('RELIANCE');
});

test('trade plan form: dropdowns, table, risk per trade, today\'s loss limit, row actions, trades not in the plan', async ({ page }) => {
  test.setTimeout(240_000);
  const email = `desk-form-${Date.now()}@e2e.local`;
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  await signIn(page, email, '/upload');
  givePlan(email);
  sql(`insert into expiry_calendar (underlying, exchange, expiry, kind) values ('NIFTY', 'NSE', '${day}', 'weekly'), ('NIFTY', 'NSE', '${day}'::date + 7, 'weekly') on conflict do nothing;
       insert into instrument_master (exchange, segment, symbol, underlying, instrument, expiry, lot_size, valid_from) values ('NSE', 'derivatives', 'NIFTY FUT E2E', 'NIFTY', 'FUTIDX', '${day}'::date + 30, 65, '${day}') on conflict do nothing;
       insert into desk_settings (user_id, risk_per_trade) select id, 3000 from users where email = '${email}'`);
  await page.goto('/upload');
  await page.setInputFiles('#file', path.join(FIX, 'zerodha_tradebook.csv'));
  await page.check('input[name=consent]');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await page.waitForURL(/\/report\//, { timeout: 90_000 });
  const card = page.locator('[data-desk-plan]');
  await expect.poll(async () => { await page.goto('/desk'); return card.count(); }, { timeout: 60_000 }).toBe(1);
  await expect(card.locator('[data-no-plan]')).toContainText('No trade plan added for today.');

  const form = card.locator('[data-plan-form="plan"]');
  // the form asks for the quantity only: no expiry or lots boxes (owner, 3 Dec 2026); the nearest expiry is shown in the preview
  await expect(form.locator('#plan-expiry, #plan-lots')).toHaveCount(0);
  const addTrade = async (o: { strike: string; entry: string; sl?: string; target?: string; qty?: string }) => {
    await page.fill('#plan-underlying', 'NIFTY');
    await expect(page.locator('#plan-kind')).toHaveValue('CE');                       // an index starts as a call
    await page.fill('#plan-strike', o.strike);
    await form.getByRole('radio', { name: 'Buy' }).click();
    await page.fill('#plan-entry', o.entry);
    await page.fill('#plan-sl', o.sl ?? '');
    await page.fill('#plan-target', o.target ?? '');
    await expect(form.getByText('Qty · lot size 65')).toBeVisible();
    await page.fill('#plan-qty', o.qty ?? '65');
    await expect(card.locator('[data-nearest-expiry]')).toContainText(`${Number(day.slice(8, 10))} `);  // the nearest open expiry
    await form.getByRole('button', { name: 'Add trade' }).click();
  };
  // a field the form can't accept is pointed at, nothing is added
  await page.fill('#plan-underlying', 'NIFTY');
  await form.getByRole('button', { name: 'Add trade' }).click();
  await expect(form.locator('[data-field-error="strike"]')).toBeVisible();

  const rows = card.locator('[data-plan-table] tbody tr[data-line]');
  await addTrade({ strike: '24300', entry: '120', target: '170' });                   // no stop-loss
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText('NIFTY 24300 CE');
  await expect(rows.nth(0)).toContainText('No SL');
  await expect(card.locator('[data-no-sl]')).toHaveText('Add a stop-loss to at least one trade to check your risk per trade.');
  await addTrade({ strike: '24400', entry: '120', sl: '60', target: '200' });         // 60 x 65 = ₹3,900 at the stop-loss
  await expect(rows).toHaveCount(2);
  await expect(card.locator('[data-no-sl]')).toHaveCount(0);
  await rows.nth(1).locator('.tc-cc-btn').click();
  await expect(card.locator('.tc-xrow')).toContainText('Over your risk per trade ₹3,000');

  // today's loss limit: pre-filled with the sum of the stop-losses, confirmed
  const limit = card.locator('[data-day-limit]');
  const prefilled = await limit.getByLabel('Daily loss limit for today (₹)').inputValue();
  expect(Number(prefilled)).toBeGreaterThan(3900);
  await limit.getByRole('button', { name: 'Confirm' }).click();
  await expect(limit.locator('[data-limit-set]')).toContainText('sum of your stop-losses');
  await addTrade({ strike: '24500', entry: '120', sl: '100' });
  await expect(rows).toHaveCount(3);
  await rows.nth(2).locator('.tc-cc-btn').click();
  await expect(card.locator('.tc-xrow').last()).toContainText("Over today's loss limit");

  // row actions
  const act = async (n: number, item: string) => { await rows.nth(n).getByRole('button', { name: 'Actions' }).click(); await page.getByRole('menuitem', { name: item }).click(); };   // the menu is drawn in <body>
  await act(1, 'Keep anyway');
  await card.getByLabel('Why keep it').fill('Hedge for my futures position');
  await card.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(rows.nth(1).locator('[data-status]')).toHaveText('Kept');
  await act(0, 'Mark taken');
  await card.locator('.tc-xrow').getByLabel('Result (₹)').fill('-1200');
  await card.locator('.tc-xrow').getByRole('button', { name: 'Save' }).click();
  await expect(rows.nth(0).locator('[data-status]')).toContainText('Taken · −₹1,200');
  await act(2, 'Remove');
  await expect(card.getByRole('button', { name: 'Show 1 removed' })).toBeVisible();
  await expect(rows).toHaveCount(2);
  await act(0, 'Edit');
  await expect(card.locator('.tc-add h4')).toHaveText('Edit trade');
  await expect(page.locator('#plan-strike')).toHaveValue('24300');
  await page.fill('#plan-sl', '100');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(rows.nth(0).locator('td').nth(4)).toHaveText('100');

  // a trade not in the plan, by the same kind of form
  const jf = card.locator('[data-plan-form="journal"]');
  await page.fill('#journal-underlying', 'BANKNIFTY');
  await page.selectOption('#journal-kind', 'PE');
  await page.fill('#journal-strike', '52000');
  await jf.getByRole('radio', { name: 'Sell' }).click();
  await page.fill('#journal-pnl', '900');
  await jf.getByRole('button', { name: 'Log trade' }).click();
  await expect(card.locator('[data-desk-journal] li')).toContainText('BANKNIFTY 52000 PE');
  const pva = page.locator('[data-desk-pva] .pva-tiles');
  await expect(pva).toContainText('Planned2');
  await expect(pva.locator('> div').nth(2)).toContainText('1');
  await expect(pva.locator('> div').nth(3).locator('b')).toHaveText('−₹1,200');

  await card.locator('.tc-tick input').first().check();
  await page.reload();
  await expect(page.locator('[data-desk-plan] .tc-tick input').first()).toBeChecked();
});

test('report Progress tab: the Desk\'s plan vs actual for the statement\'s period', async ({ page }) => {
  test.setTimeout(240_000);
  const email = `desk-prog-${Date.now()}@e2e.local`;
  await signIn(page, email, '/upload');
  givePlan(email);
  sql(`insert into plan_day_scores (user_id, plan_date, planned, taken, not_taken, unmarked, off_plan, on_plan_pnl, off_plan_pnl, rules_kept, rules_total, source)
       select id, d::date, 2, 2, 0, 0, case when d = '2025-02-04' then 1 else 0 end, 1500, case when d = '2025-02-04' then -700 else 0 end, 1, 2, 'journal'
         from users, unnest(array['2025-02-03', '2025-02-04']) d where email = '${email}'`);
  await page.goto('/upload');
  await page.setInputFiles('#file', path.join(FIX, 'zerodha_tradebook.csv'));
  await page.check('input[name=consent]');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await page.waitForURL(/\/report\//, { timeout: 90_000 });
  await page.locator('#reportRoot .tabs').getByRole('tab', { name: 'Progress' }).click();
  const p = page.locator('[data-plan-actual]');
  await expect(p).toContainText('2 days planned on the Desk, 6 Jan – 26 Mar');
  await expect(p.locator('.pva-r-tiles')).toContainText('Lines planned4');
  await expect(p.locator('.pva-r-tiles')).toContainText('Rules kept2/4');
  await expect(p.locator('tbody tr')).toHaveCount(2);
});
