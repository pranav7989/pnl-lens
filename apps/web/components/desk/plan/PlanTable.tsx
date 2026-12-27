/**
 * @file  apps/web/components/desk/plan/PlanTable.tsx
 * @area  Pages
 * @what  Today's plan as a table (owner request, 30 Nov): instrument, side, entry, SL, target, qty, risk at SL, R:R, checks (✕ / ! / ✓ counts; the row opens to show them), status (planned, taken with the result, not taken, from your tradebook) and a ⋯ menu (Edit, Mark taken, Mark not taken, Keep anyway with a reason, Remove); "No trade plan added for today." when empty; removed rows tucked away.
 */
'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { instrumentLabel } from '@pnl-lens/shared/plan/parse';
import { outcomeOf } from '@pnl-lens/shared/plan/actuals';
import { ChipCounts, Chips } from './Chips';
import { inr, qtyOf, rr, tone, type DeskPlanData, type Line } from './model';

type Editor = { id: number; kind: 'keep' | 'taken'; value: string } | null;

export default function PlanTable({ d, busy, onEdit, onDecide, onOutcome }: {
  d: DeskPlanData; busy: boolean; onEdit: (l: Line) => void;
  onDecide: (id: number, decision: 'removed' | 'kept', reason?: string) => Promise<void>; onOutcome: (id: number, taken: boolean | null, pnl?: number | null) => Promise<void>;
}) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  // the row menu is drawn in <body> at fixed coordinates under its button, so no row or opened details can cover it;
  // near the bottom of the window it opens above the button instead
  const [menuAt, setMenuAt] = useState<{ id: number; top: number; above: number; right: number } | null>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const menu = menuAt?.id ?? null;
  const setMenu = (id: number | null, el?: HTMLElement) => {
    if (id == null || !el) { setMenuAt(null); return; }
    const r = el.getBoundingClientRect();
    setMenuAt({ id, top: r.bottom + 4, above: r.top - 4, right: Math.max(8, window.innerWidth - r.right) });
  };
  useLayoutEffect(() => {
    const ul = menuRef.current;
    if (!menuAt || !ul) return;
    const h = ul.offsetHeight;
    ul.style.top = `${menuAt.top + h <= window.innerHeight - 8 ? menuAt.top : Math.max(8, menuAt.above - h)}px`;
  }, [menuAt]);
  useEffect(() => {
    if (!menuAt) return;
    const close = () => setMenuAt(null);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [menuAt]);
  const [editor, setEditor] = useState<Editor>(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const live = d.lines.filter((l) => l.decision !== 'removed'), removed = d.lines.filter((l) => l.decision === 'removed');
  const rows = showRemoved ? d.lines : live;
  const toggle = (id: number) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const num = (v: string) => { const n = Number(v.replace(/[,₹\s]/g, '').replace(/^−/, '-')); return v.trim() !== '' && Number.isFinite(n) ? n : null; };
  const anySl = live.some((l) => l.parsed.sl != null);

  if (!live.length && !removed.length) {
    return <div className="tc-empty" data-no-plan><b>{d.noPlanToday}</b><span className="muted small">Add your first trade with the form above.</span></div>;
  }
  return (
    <div className="tc-table-wrap">
      {!live.length && <div className="tc-empty" data-no-plan><b>{d.noPlanToday}</b><span className="muted small">Every trade of today&apos;s plan was removed.</span></div>}
      {live.length > 0 && d.riskPerTrade != null && !anySl && <p className="tc-info" data-no-sl>{d.noSlForRisk}</p>}
      <div className="rv-tw">
        <table className="tc-table" data-plan-table>
          <thead><tr><th>#</th><th>Instrument</th><th>Side</th><th className="n">Entry</th><th className="n">SL</th><th className="n">Target</th><th className="n">Qty</th>
            <th className="n">Risk at SL</th><th className="n">R:R</th><th>Checks</th><th>Status</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {rows.map((l, i) => {
              const p = l.parsed, q = qtyOf(p, d.context.lots), o = outcomeOf(l.outcome), ratio = rr(p), chips = l.check_result?.chips ?? [];
              const isOpen = open.has(l.id), gone = l.decision === 'removed', blocked = chips.some((c) => c.level === 'block');
              const status = gone ? 'Removed' : o.taken === true ? <>Taken{o.pnl != null && <> · <b className={tone(o.pnl)}>{inr(o.pnl)}</b></>}{o.from === 'tradebook' && <small> · tradebook</small>}</>
                : o.taken === false ? 'Not taken' : l.decision === 'kept' ? 'Kept' : 'Planned';
              return [
                <tr key={l.id} className={`${gone ? 'gone' : ''}${blocked && !gone ? ' blocked' : ''}`} data-line={l.id}>
                  <td className="mut tc-c-n" data-label="#">{i + 1}</td>
                  <td className="tc-c-inst" data-label="Instrument"><b>{instrumentLabel(p)}</b>{p.time && <small className="mut"> · {p.time}</small>}{p.note && <small className="tc-note">{p.note}</small>}</td>
                  <td data-label="Side"><span className={`tc-sidepill ${p.side}`}>{p.side === 'buy' ? 'Buy' : 'Sell'}</span></td>
                  <td className="n" data-label="Entry">{p.entry ?? '—'}</td><td className="n" data-label="SL">{p.sl ?? '—'}</td><td className="n" data-label="Target">{p.target ?? '—'}</td>
                  <td className="n" data-label="Qty">{q ?? '—'}{p.lots != null && <small className="mut"> ({p.lots} lot{p.lots === 1 ? '' : 's'})</small>}</td>
                  <td className="n" data-label="Risk at SL">{l.check_result?.loss_at_sl != null ? inr(l.check_result.loss_at_sl, false) : <span className="mut">No SL</span>}</td>
                  <td className="n" data-label="R:R">{ratio != null ? `1:${ratio.toFixed(1)}` : '—'}</td>
                  <td data-label="Checks">{gone ? '' : <button type="button" className="tc-cc-btn" aria-expanded={isOpen} onClick={() => toggle(l.id)}><ChipCounts chips={chips} /></button>}</td>
                  <td data-status data-label="Status">{status}</td>
                  <td className="tc-menu-cell">
                    {!gone && (
                      <>
                        <button type="button" className="tc-menu-btn" aria-label="Actions" aria-haspopup="menu" aria-expanded={menu === l.id} onClick={(e) => setMenu(menu === l.id ? null : l.id, e.currentTarget)}>⋯</button>
                        {menu === l.id && createPortal(
                          <ul ref={menuRef} className="tc-menu" role="menu" style={{ top: menuAt!.top, right: menuAt!.right }} onMouseLeave={() => setMenu(null)}>
                            <li><button role="menuitem" type="button" onClick={() => { setMenu(null); onEdit(l); }}>Edit</button></li>
                            {o.from !== 'tradebook' && <li><button role="menuitem" type="button" onClick={() => { setMenu(null); setEditor({ id: l.id, kind: 'taken', value: o.pnl != null ? String(o.pnl) : '' }); setOpen((s) => new Set(s).add(l.id)); }}>{o.taken ? 'Change result' : 'Mark taken'}</button></li>}
                            {o.from !== 'tradebook' && o.taken !== false && <li><button role="menuitem" type="button" disabled={busy} onClick={() => { setMenu(null); onOutcome(l.id, false); }}>Mark not taken</button></li>}
                            {l.decision !== 'kept' && chips.some((c) => c.level === 'block' || c.level === 'caution') &&
                              <li><button role="menuitem" type="button" onClick={() => { setMenu(null); setEditor({ id: l.id, kind: 'keep', value: '' }); setOpen((s) => new Set(s).add(l.id)); }}>Keep anyway</button></li>}
                            <li><button role="menuitem" type="button" className="danger" disabled={busy} onClick={() => { setMenu(null); onDecide(l.id, 'removed'); }}>Remove</button></li>
                          </ul>, document.body,
                        )}
                      </>
                    )}
                  </td>
                </tr>,
                isOpen && !gone && (
                  <tr key={`${l.id}-x`} className="tc-xrow"><td /><td colSpan={11}>
                    <Chips chips={chips} />
                    {l.decision === 'kept' && <p className="muted small tc-kept">Kept: {l.keep_reason}</p>}
                    {editor?.id === l.id && (
                      <form className="tc-row tc-inline" onSubmit={async (e) => {
                        e.preventDefault();
                        if (editor.kind === 'keep') await onDecide(l.id, 'kept', editor.value);
                        else await onOutcome(l.id, true, num(editor.value));
                        setEditor(null);
                      }}>
                        {editor.kind === 'keep'
                          ? <input className="field" aria-label="Why keep it" placeholder="One line on why you are keeping it" value={editor.value} onChange={(e) => setEditor({ ...editor, value: e.target.value })} />
                          : <input className="field tc-money" aria-label="Result (₹)" inputMode="decimal" placeholder="Result ₹, e.g. -1200" value={editor.value} onChange={(e) => setEditor({ ...editor, value: e.target.value })} />}
                        <button type="submit" className="btn" disabled={busy || (editor.kind === 'keep' && editor.value.trim().length < 3)}>{editor.kind === 'keep' ? 'Keep' : 'Save'}</button>
                        <button type="button" className="btn ghost" onClick={() => setEditor(null)}>Cancel</button>
                      </form>
                    )}
                  </td></tr>
                ),
              ];
            })}
          </tbody>
          <tfoot><tr><td colSpan={7} className="mut">{live.length} trade{live.length === 1 ? '' : 's'} planned{d.journal.length ? ` · ${d.journal.length} not in the plan` : ''}</td>
            <td className="n"><b>{inr(d.limit.slSum, false)}</b></td><td colSpan={4} className="mut">{d.limit.amount ? `of today's limit ${inr(d.limit.amount, false)}` : 'planned loss at stop-loss'}</td></tr></tfoot>
        </table>
      </div>
      {removed.length > 0 && <button type="button" className="tc-link tc-show-removed" onClick={() => setShowRemoved(!showRemoved)}>{showRemoved ? 'Hide removed' : `Show ${removed.length} removed`}</button>}
    </div>
  );
}
