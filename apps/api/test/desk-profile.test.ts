/**
 * @file  apps/api/test/desk-profile.test.ts
 * @area  Tests
 * @what  GET /desk/profile: sign-in, then an active plan and a live report are needed; watch-outs from the latest live report (traits, costliest cluster, a strength; the report's words; no advice wording), the report named and linked, the date line and the tradebook hint; each trader sees only their own; report changes ask for a rebuild; GET /reports/:id carries the Desk's plan vs actual for the report's period.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { testDbAvailable, makeUser, givePlan, readyAnalysis, golden } from '@pnl-lens/db/testing';
import { createReportFromAnalysis } from '@pnl-lens/db';
import { isAdvice } from '@pnl-lens/shared/plan/templates';
import { testApp, as, type TestApp } from './helpers.js';

const ok = await testDbAvailable();

describe.skipIf(!ok)('desk profile', () => {
  let x: TestApp;
  beforeAll(async () => { x = await testApp('t_api_desk_profile'); });
  afterAll(async () => { await x?.close(); });
  const get = async (u?: string) => x.app.inject({ method: 'GET', url: '/api/v1/desk/profile', headers: await as(u) });
  it('access: signed in, then a plan, then a report; watch-outs straight from the report', async () => {
    expect((await get()).statusCode).toBe(401);
    const u = await makeUser(x.t);
    expect((await get(u)).json()).toEqual({ access: 'no_plan', profile: null });
    await givePlan(x.t, u, { reports: 2 });
    expect((await get(u)).json()).toEqual({ access: 'no_report', profile: null });
    const { analysisId } = await readyAnalysis(x.t, u, { report: golden('zerodha_tradebook_csv') });
    const res = await x.app.inject({ method: 'POST', url: '/api/v1/reports', headers: await as(u), payload: { analysisId } });
    expect(res.statusCode).toBe(201);
    expect(x.queue.profiles).toContain(u);                                     // the Trade Check profile follows the reports
    const j = (await get(u)).json();
    expect(j.access).toBe('ok');
    expect(j.profile).toMatchObject({ report: { id: res.json().id }, periodTo: '2025-03-26', checkedAgainst: 'Checked against your trades up to 26 Mar 2025' });
    expect(j.profile.watchouts.map((w: any) => [w.kind, w.tone, w.title])).toEqual([
      ['trait', 'weak', 'Moving the goalposts'], ['trait', 'weak', 'Tilt'], ['cluster', 'weak', 'Option type'], ['strength', 'strong', 'What’s working'],
    ]);
    expect(j.profile.watchouts[0].text).toBe('9 positions lost more than half their value before being closed.');
    for (const w of j.profile.watchouts) { expect(isAdvice(w.text), w.text).toBe(false); expect(isAdvice(w.title)).toBe(false); }
    await x.app.inject({ method: 'DELETE', url: `/api/v1/reports/${res.json().id}`, headers: await as(u) });
    expect(x.queue.profiles.filter((id) => id === u)).toHaveLength(2);
    expect((await get(u)).json()).toEqual({ access: 'no_report', profile: null });
  });

  it('the latest live report is used; each trader sees only their own; the tradebook hint from the profile', async () => {
    const u = await makeUser(x.t), other = await makeUser(x.t);
    await givePlan(x.t, u, { reports: 3 });
    for (const g of ['zerodha_tradebook_csv', 'zerodha_fo_statement_xlsx']) {
      const { analysisId } = await readyAnalysis(x.t, u, { report: golden(g) });
      await createReportFromAnalysis(x.t.app, u, analysisId, null);
    }
    await x.t.admin.query(`insert into trader_profiles (user_id, active_version, n_trades, unavailable) values ($1, 1, 28, '{side,time_bucket}')`, [u]);
    const j = (await get(u)).json();
    expect(j.profile.watchouts[0]).toMatchObject({ kind: 'trait', title: 'Tail risk blindness', text: 'Just three trades account for 92% of everything you lost.' });
    expect(j.profile.unlockTime).toBe('Upload a tradebook to unlock time-of-day checks.');
    await givePlan(x.t, other, { reports: 1 });
    const { analysisId: a2 } = await readyAnalysis(x.t, other, { report: golden('dhan_tradebook_csv') });
    await createReportFromAnalysis(x.t.app, other, a2, null);
    expect((await get(other)).json().profile.watchouts[0].title).toBe('Tail risk blindness');
    expect((await get(other)).json().profile.watchouts[0].text).toBe('Just three trades account for 58% of everything you lost.');
  });

  it('a report carries the Desk\'s plan vs actual for its own period only', async () => {
    const u = await makeUser(x.t);
    await givePlan(x.t, u, { reports: 2 });
    const { analysisId } = await readyAnalysis(x.t, u, { report: golden('zerodha_tradebook_csv') });     // 6 Jan – 26 Mar 2025
    const id = await createReportFromAnalysis(x.t.app, u, analysisId, null);
    const score = (d: string, taken: number, on: number, off: number) => x.t.admin.query(`insert into plan_day_scores (user_id, plan_date, planned, taken, not_taken, unmarked, off_plan,
      on_plan_pnl, off_plan_pnl, rules_kept, rules_total, source) values ($1, $2, 2, $3, 0, 0, $4, $5, 0, $3, $3, 'journal')`, [u, d, taken, off, on]);
    const empty = (await x.app.inject({ method: 'GET', url: `/api/v1/reports/${id}`, headers: await as(u) })).json();
    expect(empty.planActual).toBeNull();
    await score('2025-02-03', 2, 1500, 0); await score('2025-02-04', 1, -700, 1); await score('2025-05-01', 2, 9999, 0);   // the last is after the period
    const r = (await x.app.inject({ method: 'GET', url: `/api/v1/reports/${id}`, headers: await as(u) })).json();
    expect(r.planActual).toMatchObject({ from: '2025-01-06', to: '2025-03-26', days: 2, planned: 4, taken: 3, offPlan: 1, onPlanPnl: 800, rulesKept: 3, rulesTotal: 3 });
  });
});
