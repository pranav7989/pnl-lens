/**
 * @file  packages/shared/test/trade-check-form.test.ts
 * @area  Tests
 * @what  Desk plan form (owner request, 30 Nov; quantity only since 3 Dec): validateLine field rules and the same ParsedLine as a typed line; the chosen expiry used for the checks; risk per trade checked only when the day has a stop-loss; today's loss limit (and no second chip from the standing rule); watch-outs from the report (traits, costliest cluster, strength) on the golden reports with no advice wording.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { validateLine, parseLine, formatLine, instrumentLabel } from '../src/plan/parse';
import { checkDay, check, contextFrom, type CheckContextData } from '../src/plan/check';
import { watchoutsFromReport } from '../src/plan/watchouts';
import { isAdvice } from '../src/plan/templates';

const golden = (n: string) => JSON.parse(fs.readFileSync(path.resolve(__dirname, `../../engine/test/golden/${n}.json`), 'utf8')).report;
const base: CheckContextData = { date: '2026-11-30', time: '10:00', expiries: [
  { underlying: 'NIFTY', exchange: 'NSE', expiry: '2026-12-01', kind: 'weekly' }, { underlying: 'NIFTY', exchange: 'NSE', expiry: '2026-12-29', kind: 'monthly' }],
  lots: { NIFTY: 65 }, costs: {}, profile: null, rules: [] };
const form = (o: Record<string, unknown> = {}) => validateLine({ underlying: 'nifty', kind: 'CE', strike: '24300', expiry: '2026-12-01', side: 'buy', entry: '120', sl: '90', target: '170', lots: '1', ...o },
  { expiries: ['2026-12-01', '2026-12-29'] });

describe('the form', () => {
  it('gives the same line as typing it, plus the chosen expiry and the note', () => {
    const f = form({ note: 'Breakout above 24,250' }), t = parseLine('NIFTY 24300 CE buy 120, SL 90, target 170, 1 lot');
    expect({ ...f, expiry: null, note: null }).toEqual({ ...t, expiry: null, note: null });
    expect([f.expiry, f.note, f.ok]).toEqual(['2026-12-01', 'Breakout above 24,250', true]);
    expect(instrumentLabel(f)).toBe('NIFTY 24300 CE · 1 Dec');
    expect(formatLine(f)).toBe('NIFTY 24300 CE · exp 1 Dec · buy · 120 · SL 90 · target 170 · 1 lot');
  });
  it('field rules', () => {
    const f = (o: Record<string, unknown>) => form(o).errors.map((e) => e.field);
    expect(f({ underlying: '' })).toContain('underlying');
    expect(f({ underlying: 'NIFTY 50!' })).toContain('underlying');
    expect(f({ kind: 'XX' })).toContain('kind');
    expect(f({ strike: '' })).toContain('strike');
    expect(f({ side: null })).toContain('side');
    expect(f({ entry: 'abc' })).toContain('entry');
    expect(f({ sl: '130' })).toContain('sl');                       // a buy's SL above the entry
    expect(f({ target: '100' })).toContain('target');
    expect(f({ lots: '1.5' })).toContain('size');
    expect(f({ expiry: '2026-12-02' })).toContain('expiry');        // not an open contract
    expect(f({ time: '25:00' })).toContain('time');
    expect(f({ note: 'x'.repeat(201) })).toContain('note');
    expect(validateLine({ underlying: 'RELIANCE', kind: 'EQ', side: 'sell', entry: '2500', sl: '2550', qty: '10' })).toMatchObject({ ok: true, qty: 10, lots: null, expiry: null });
    expect(form({ sl: '', target: '' }).ok).toBe(true);               // SL and target are optional
  });
  it('quantity only, no expiry (owner, 3 Dec 2026): the same checks as 1 lot on the nearest expiry', () => {
    const q = validateLine({ underlying: 'NIFTY', kind: 'CE', strike: '24300', side: 'buy', entry: '120', sl: '90', target: '170', qty: '65' });
    expect(q).toMatchObject({ ok: true, qty: 65, lots: null, expiry: null });
    const a = check(q, contextFrom(base)), b = check(form(), contextFrom(base));
    expect(a.features).toMatchObject({ dte: '1', expiry_kind: 'weekly' });             // the nearest open expiry
    expect([a.qty, a.loss_at_sl]).toEqual([b.qty, b.loss_at_sl]);
    expect(validateLine({ underlying: 'NIFTY', kind: 'FUT', side: 'sell', entry: '24300', qty: '75' })).toMatchObject({ ok: true, qty: 75 });   // not a lot multiple: the trader's own
    const f = (o: Record<string, unknown>) => validateLine({ underlying: 'NIFTY', kind: 'CE', strike: '24300', side: 'buy', entry: '120', ...o }).errors.map((e) => e.field);
    expect(f({ qty: '6.5' })).toContain('size');
    expect(f({ qty: '0' })).toContain('size');
    expect(f({})).toContain('size');
  });
  it('the chosen contract is the one checked (dte, weekly/monthly)', () => {
    expect(check(form(), contextFrom(base)).features).toMatchObject({ dte: '1', expiry_kind: 'weekly' });
    expect(check(form({ expiry: '2026-12-29' }), contextFrom(base)).features).toMatchObject({ dte: '5+', expiry_kind: 'monthly' });
  });
});

describe('risk per trade and today\'s loss limit', () => {
  const block = (r: ReturnType<typeof checkDay>[number]) => r!.chips.filter((c) => c.level === 'block').map((c) => c.text);
  it('risk per trade: only once the day has a stop-loss', () => {
    const big = form({ lots: '2', sl: '80' });                       // 40 x 130 = ₹5,200 at the stop-loss
    expect(block(checkDay([{ parsed: big, removed: false }], { ...base, riskPerTrade: 3000 })[0])).toEqual(['Over your risk per trade ₹3,000 · this trade risks ₹5,200 at its stop-loss']);
    const noSl = form({ sl: '' });
    expect(block(checkDay([{ parsed: noSl, removed: false }], { ...base, riskPerTrade: 3000 })[0])).toEqual([]);
    expect(isAdvice('Over your risk per trade ₹3,000 · this trade risks ₹5,200 at its stop-loss')).toBe(false);
  });
  it('today\'s limit replaces the standing daily-loss rule (one chip, not two)', () => {
    const lines = [{ parsed: form(), removed: false }, { parsed: form({ strike: '24400' }), removed: false }];   // ₹1,950 each
    const rule = [{ id: 1, kind: 'max_daily_loss' as const, params: { amount: 3000 } }];
    expect(block(checkDay(lines, { ...base, rules: rule })[1])).toEqual(['Breaks your rule: "Daily loss limit ₹3,000" · planned loss at stop-loss ₹3,900']);
    expect(block(checkDay(lines, { ...base, rules: rule, dayLimit: 3500 })[1])).toEqual(['Over today\'s loss limit ₹3,500 · planned loss at stop-loss ₹3,900']);
    expect(block(checkDay(lines, { ...base, rules: rule, dayLimit: 3900 })[1])).toEqual([]);                  // the sum of the SLs, confirmed
  });
});

describe('watch-outs from the report', () => {
  it('traits, the costliest cluster and a strength, in the report\'s words', () => {
    const w = watchoutsFromReport(golden('zerodha_tradebook_csv'));
    expect(w.map((x) => [x.kind, x.tone, x.title])).toEqual([['trait', 'weak', 'Moving the goalposts'], ['trait', 'weak', 'Tilt'], ['cluster', 'weak', 'Option type'], ['strength', 'strong', 'What’s working']]);
    expect(w[2].text).toMatch(/^Puts \(PE\) is the worst of the set: 25 trades, 40% wins, −₹17,746/);
    const st = watchoutsFromReport(golden('zerodha_fo_statement_xlsx'));
    expect(st.find((x) => x.kind === 'cluster')!.text).toMatch(/^Most of the bleeding is in ₹2\.00L\+/);           // capitalised after the title
    for (const g of ['zerodha_tradebook_csv', 'dhan_tradebook_csv', 'zerodha_fo_statement_xlsx', 'binance_trades_csv', 'groww_pnl_csv'])
      for (const x of watchoutsFromReport(golden(g))) { expect(isAdvice(x.text), x.text).toBe(false); expect(isAdvice(x.title), x.title).toBe(false); }
    expect(watchoutsFromReport({})).toEqual([]);
  });
});
