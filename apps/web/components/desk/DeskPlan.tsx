/**
 * @file  apps/web/components/desk/DeskPlan.tsx
 * @area  Pages
 * @what  Desk "Trade plan for the day" (Trade Check phases 2–3, form + table since 30 Nov): "No trade plan added for today." until there is one; the day bar (today's loss limit pre-filled with the sum of stop-losses to confirm, risk per trade, planned risk); your rules and suggestions; the add-a-trade form with a live check; today's plan as a table; trades not in the plan; the checklist; the "Plan vs actual" card.
 */
'use client';
import { useRef, useState } from 'react';
import { instrumentLabel, type LineFields } from '@pnl-lens/shared/plan/parse';
import { api, type ApiError } from '@/lib/api-browser';
import PlanForm from './plan/PlanForm';
import PlanTable from './plan/PlanTable';
import DayLimit from './plan/DayLimit';
import PlanVsActual from './plan/PlanVsActual';
import { fromParsed, inr, tone, type DeskPlanData, type FormValues, type Line, type Rule, type Suggestion } from './plan/model';

export type { DeskPlanData } from './plan/model';

export default function DeskPlan({ initial, tradingDay = true }: { initial: DeskPlanData; tradingDay?: boolean }) {
  const [d, setD] = useState(initial);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; values: FormValues } | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLDivElement>(null);
  const date = d.context.date;

  const run = async (fn: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true); setMsg('');
    try { await fn(); return true; } catch (e) { setMsg((e as ApiError).message); return false; } finally { setBusy(false); }
  };
  const reload = async () => setD(await api<DeskPlanData>(`/desk/context?date=${date}`));
  const submitLine = (fields: LineFields) => run(async () => {
    if (editing) await api(`/desk/lines/${editing.id}`, { method: 'PATCH', body: { line: fields } });
    else await api(`/desk/plans/${date}/lines`, { body: { line: fields } });
    await reload(); setEditing(null);
  });
  const decide = async (id: number, decision: 'removed' | 'kept', reason?: string) => { await run(async () => { await api(`/desk/lines/${id}/decision`, { method: 'PATCH', body: { decision, reason } }); await reload(); }); };
  const outcome = async (id: number, taken: boolean | null, pnl?: number | null) => { await run(async () => { await api(`/desk/lines/${id}/outcome`, { method: 'PATCH', body: { taken, pnl: pnl ?? null } }); await reload(); }); };
  const setLimit = (amount: number | null, source: 'manual' | 'sl_sum' | 'usual') => run(async () => { await api(`/desk/plans/${date}/limit`, { method: 'PUT', body: { amount, source } }); await reload(); });
  const logTrade = (fields: LineFields, extra: { pnl: number | null }) => run(async () => { await api(`/desk/journal/${date}`, { body: { line: fields, pnl: extra.pnl } }); await reload(); });
  const unlog = (id: number) => run(async () => { await api(`/desk/journal/${id}`, { method: 'DELETE' }); await reload(); });
  const accept = (s: Suggestion) => run(async () => {
    const params = s.needs === 'amount' ? { amount: Number(amounts[s.key]) } : s.params;
    await api('/desk/rules', { body: { kind: s.kind, params, source: 'suggested', suggestion: s.key } }); await reload();
  });
  const ignore = (s: Suggestion) => run(async () => { await api('/desk/rules/dismiss', { body: { kind: s.kind, params: s.needs === 'amount' ? { amount: 1 } : s.params, suggestion: s.key } }); await reload(); });
  const ruleOff = (r: Rule) => run(async () => { await api(`/desk/rules/${r.id}`, { method: 'PATCH', body: { active: false } }); await reload(); });
  const tick = (i: number) => run(async () => {
    const items = d.checklist.map((c, k) => (k === i ? { ...c, done: !c.done } : c));
    setD({ ...d, checklist: items });
    await api(`/desk/checklist/${date}`, { method: 'PUT', body: { items } });
  });
  const edit = (l: Line) => { setEditing({ id: l.id, values: fromParsed(l.parsed, d.context.lots) }); formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const live = d.lines.filter((l) => l.decision !== 'removed');

  return (
    <>
    {tradingDay && !live.length && d.context.time >= '09:00' && <p className="tc-banner" role="status" data-no-plan-banner>{d.noPlanToday}</p>}
    <section className="panel tc" aria-labelledby="tc-h" data-desk-plan>
      <div className="rv-ph"><h3 id="tc-h">Trade plan for the day</h3>{d.checkedAgainst && <small>{d.checkedAgainst}</small>}</div>

      <DayLimit d={d} busy={busy} onSet={setLimit} />

      <div className="tc-rules" data-desk-rules>
        <span className="tc-k">Your rules</span>
        {d.rules.length ? d.rules.map((r) => (
          <span key={r.id} className="tc-rule">{r.label}<button type="button" aria-label={`Switch off: ${r.label}`} onClick={() => ruleOff(r)} disabled={busy}>×</button></span>
        )) : <span className="muted small">None yet: accept a suggestion below.</span>}
      </div>
      {d.suggestions.length > 0 && (
        <details className="tc-sugg" data-desk-suggestions open={!d.rules.length}>
          <summary><span className="tc-k">Suggested from your trades</span> <span className="muted small">({d.suggestions.length})</span></summary>
          <ul>
            {d.suggestions.map((s) => (
              <li key={s.key} data-suggestion={s.key}>
                <div><b>{s.label}</b><span className="muted small">{s.why}</span></div>
                <div className="tc-sugg-act">
                  {s.needs === 'amount' && <input className="field" inputMode="decimal" aria-label="Daily loss limit (₹)" placeholder="₹ amount" value={amounts[s.key] ?? ''} onChange={(e) => setAmounts({ ...amounts, [s.key]: e.target.value })} />}
                  <button type="button" className="btn ghost" onClick={() => accept(s)} disabled={busy || (s.needs === 'amount' && !(Number(amounts[s.key]) > 0))}>Accept</button>
                  <button type="button" className="btn ghost tc-quiet" onClick={() => ignore(s)} disabled={busy}>Ignore</button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="tc-add" ref={formRef}>
        <h4 className="tc-h4">{editing ? 'Edit trade' : 'Add a trade'}</h4>
        <PlanForm d={d} mode="plan" busy={busy} initial={editing?.values} editingId={editing?.id ?? null}
          onSubmit={(f) => submitLine(f)} onCancel={editing ? () => setEditing(null) : undefined} />
      </div>
      {msg && <p className="status err" role="status">{msg}</p>}

      <h4 className="tc-h4">Today&apos;s plan</h4>
      <PlanTable d={d} busy={busy} onEdit={edit} onDecide={decide} onOutcome={outcome} />

      <div className="tc-journal" data-desk-journal>
        <h4 className="tc-h4">Trades not in the plan</h4>
        {d.journal.length > 0 && (
          <ul>{d.journal.map((j) => (
            <li key={j.id}><span>{j.parsed?.underlying ? `${instrumentLabel(j.parsed)} · ${j.parsed.side === 'sell' ? 'Sell' : 'Buy'}` : j.raw_text}</span>
              {j.pnl != null && <b className={tone(j.pnl)}>{inr(j.pnl)}</b>}
              <button type="button" aria-label={`Remove: ${j.raw_text}`} onClick={() => unlog(j.id)} disabled={busy}>×</button></li>
          ))}</ul>
        )}
        <PlanForm d={d} mode="journal" busy={busy} onSubmit={logTrade} />
      </div>

      <div className="tc-check" data-desk-checklist>
        <span className="tc-k">Before the open</span>
        {d.checklist.map((c, i) => (
          <label key={c.text} className="tc-tick"><input type="checkbox" checked={c.done} onChange={() => tick(i)} />{c.text}</label>
        ))}
      </div>
      {d.unlockTime && <p className="muted small">{d.unlockTime}</p>}
      <p className="desk-wo-foot">{d.disclaimer}</p>
    </section>
    <PlanVsActual score={d.score} history={d.history} time={d.context.time} />
    </>
  );
}
