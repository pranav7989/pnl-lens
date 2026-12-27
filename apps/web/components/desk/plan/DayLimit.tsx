/**
 * @file  apps/web/components/desk/plan/DayLimit.tsx
 * @area  Pages
 * @what  The trade plan's day bar (owner request, 30 Nov): today's daily loss limit, pre-filled with the sum of the planned trades' losses at their stop-losses for the trader to confirm (or typed, or their usual limit); their risk per trade; and a meter of the planned loss at SL against the day's limit.
 */
'use client';
import { useEffect, useState } from 'react';
import { inr, type DeskPlanData } from './model';

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const SOURCE: Record<string, string> = { sl_sum: 'sum of your stop-losses', usual: 'your usual limit', manual: 'typed' };

export default function DayLimit({ d, busy, onSet }: { d: DeskPlanData; busy: boolean; onSet: (amount: number | null, source: 'manual' | 'sl_sum' | 'usual') => void }) {
  // rounded up, so confirming the sum never leaves the plan a few paise over its own limit
  const L = d.limit, slSum = Math.ceil(L.slSum - 1e-9);
  const suggested = L.amount ?? (slSum > 0 ? slSum : L.usual ?? null);
  const [value, setValue] = useState(suggested != null ? String(Math.round(suggested)) : '');
  const [editing, setEditing] = useState(L.amount == null);
  useEffect(() => { if (L.amount == null) setValue(slSum > 0 ? String(slSum) : L.usual != null ? String(Math.round(L.usual)) : ''); }, [slSum, L.amount, L.usual]);
  const n = Number(value.replace(/[,₹\s]/g, ''));
  const valid = value.trim() !== '' && Number.isFinite(n) && n > 0;
  const source = (x: number): 'manual' | 'sl_sum' | 'usual' => (slSum > 0 && x === slSum ? 'sl_sum' : L.usual != null && x === Math.round(L.usual) ? 'usual' : 'manual');
  const pct = L.amount ? Math.min(100, (L.slSum / L.amount) * 100) : 0;
  const over = L.amount != null && L.slSum > L.amount;

  return (
    <div className="tc-day" data-day-limit>
      <div className="tc-day-limit">
        <span className="tc-fl">Daily loss limit for today</span>
        {editing ? (
          <form className="tc-row" onSubmit={(e) => { e.preventDefault(); if (valid) { onSet(n, source(n)); setEditing(false); } }}>
            <input className="field tc-money" inputMode="decimal" aria-label="Daily loss limit for today (₹)" placeholder="₹ amount" value={value} onChange={(e) => setValue(e.target.value)} />
            <button type="submit" className="btn" disabled={busy || !valid}>Confirm</button>
            {L.amount != null && <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>}
          </form>
        ) : (
          <p className="tc-day-set" data-limit-set><b>{inr(L.amount!, false)}</b> <span className="muted small">· {SOURCE[L.source ?? 'manual']}{L.setAt ? ` · set ${hhmm(L.setAt)}` : ''}</span>
            <button type="button" className="tc-link" onClick={() => setEditing(true)}>Change</button></p>
        )}
        <p className="muted small tc-day-hint">
          {slSum > 0 ? <>Sum of your stop-losses: <b>{inr(slSum, false)}</b>{editing && value !== String(slSum) && <button type="button" className="tc-link" onClick={() => setValue(String(slSum))}>Use it</button>}</> : 'Add stop-losses to your trades to pre-fill this with their total.'}
          {L.usual != null && editing && <> · <button type="button" className="tc-link" onClick={() => setValue(String(Math.round(L.usual!)))}>Use my usual {inr(L.usual, false)}</button></>}
        </p>
      </div>
      <div className="tc-day-risk">
        <span className="tc-fl">Risk per trade</span>
        <p className="tc-day-set">{d.riskPerTrade ? <b>{inr(d.riskPerTrade, false)}</b> : <span className="muted small">Not set</span>}
          <a className="tc-link" href="#desk-calc-h">{d.riskPerTrade ? 'Change' : 'Set it'}</a></p>
        <p className="muted small tc-day-hint">Checked once a trade has a stop-loss.</p>
      </div>
      <div className="tc-day-meter" data-limit-meter>
        <span className="tc-fl">Planned loss at stop-loss</span>
        <p className="tc-day-set"><b className={over ? 'loss' : ''}>{inr(L.slSum, false)}</b>{L.amount ? <span className="muted small"> of {inr(L.amount, false)}</span> : null}</p>
        {L.amount ? <div className={`tc-meter${over ? ' over' : pct >= 80 ? ' near' : ''}`} role="img" aria-label={`${Math.round(pct)}% of today's limit`}><i style={{ width: `${pct}%` }} /></div> : null}
      </div>
    </div>
  );
}
