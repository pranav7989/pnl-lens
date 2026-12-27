/**
 * @file  apps/web/components/desk/plan/PlanForm.tsx
 * @area  Pages
 * @what  The Desk's add-a-trade form (owner request, 30 Nov): instrument (searchable list of indices and the instruments you traded, or any symbol), type, strike, buy/sell, entry, stop-loss, target, quantity (the lot size shown; no expiry or lots boxes since 3 Dec: the nearest open expiry is used and shown), time and a note; inline field checks; a live preview (risk at SL, reward, R:R and the Trade Check chips). Also used, shorter, to log a trade that was not in the plan.
 */
'use client';
import { useEffect, useMemo, useState } from 'react';
import { validateLine, expiryLabel, type LineField, type LineFields } from '@pnl-lens/shared/plan/parse';
import { checkDay } from '@pnl-lens/shared/plan/check';
import { Chips } from './Chips';
import { dayInput, emptyForm, expiriesFor, INDEXES, inr, qtyOf, rr, toFields, type DeskPlanData, type FormValues, type Kind } from './model';

const KIND_LABEL: Record<Kind, string> = { CE: 'Call (CE)', PE: 'Put (PE)', FUT: 'Future', EQ: 'Equity' };

/** one labelled field (kept outside the form so inputs keep their focus while typing) */
function F({ f, htmlFor, label, children, err }: { f: string; htmlFor: string; label: string; children: React.ReactNode; err?: string }) {
  return (
    <label className={`tc-f tc-f-${f}${err ? ' bad' : ''}`} htmlFor={htmlFor}>
      <span className="tc-fl">{label}</span>{children}{err && <small className="tc-ferr" data-field-error={f}>{err}</small>}
    </label>
  );
}

export default function PlanForm({ d, mode, initial, editingId = null, busy, onSubmit, onCancel }: {
  d: DeskPlanData; mode: 'plan' | 'journal'; initial?: FormValues; editingId?: number | null; busy: boolean;
  onSubmit: (fields: LineFields, extra: { pnl: number | null }) => Promise<boolean>; onCancel?: () => void;
}) {
  const [v, setV] = useState<FormValues>(initial ?? emptyForm());
  const [kindTouched, setKindTouched] = useState(!!initial);
  const [shown, setShown] = useState<Set<LineField>>(new Set());
  const [tried, setTried] = useState(false);
  const [pnl, setPnl] = useState('');
  useEffect(() => { if (initial) { setV(initial); setKindTouched(true); setShown(new Set()); setTried(false); } }, [initial]);

  const set = (k: keyof FormValues, val: string) => setV((x) => ({ ...x, [k]: val }));
  const touch = (f: LineField) => setShown((s) => new Set(s).add(f));
  const u = v.underlying.trim().toUpperCase();
  const lot = d.context.lots[u] ?? null;
  // no expiry box: options and futures are checked against the nearest open contract, shown in the preview
  const nearest = useMemo(() => (v.kind === 'EQ' || !u ? null : expiriesFor(d, u, v.kind)[0] ?? null), [d, u, v.kind]);

  // an index defaults to a call, anything else to equity, until the trader picks a type (checked against the nearest expiry)
  const pickUnderlying = (val: string) => {
    const up = val.trim().toUpperCase();
    setV((x) => ({ ...x, underlying: val, kind: kindTouched || !up ? x.kind : INDEXES.has(up) ? 'CE' : 'EQ' }));
  };

  const parsed = useMemo(() => validateLine(toFields(v)), [v]);
  // a journal trade needs what was traded, not the plan's prices
  const errors = mode === 'journal' ? parsed.errors.filter((e) => ['underlying', 'kind', 'side', 'strike'].includes(e.field)) : parsed.errors;
  const ok = errors.length === 0;
  const errOf = (f: LineField) => (tried || shown.has(f) ? errors.find((e) => e.field === f)?.message : undefined);

  const preview = useMemo(() => {
    if (mode !== 'plan' || !parsed.ok) return null;
    const lines = d.lines.map((l) => (l.id === editingId ? { ...dayInput(l), parsed } : dayInput(l)));
    const all = editingId ? lines : [...lines, { parsed, removed: false }];
    const i = editingId ? d.lines.findIndex((l) => l.id === editingId) : all.length - 1;
    return checkDay(all, d.context)[i];
  }, [mode, parsed, d, editingId]);
  const qty = qtyOf(parsed, d.context.lots);
  const reward = qty && parsed.entry != null && parsed.target != null ? Math.abs(parsed.target - parsed.entry) * qty : null;
  const ratio = rr(parsed);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setTried(true);
    if (!ok) return;
    const p = pnl.trim() === '' ? null : Number(pnl.replace(/[,₹\s]/g, '').replace(/^−/, '-'));
    if (await onSubmit(toFields(v), { pnl: Number.isFinite(p) ? p : null })) {
      setV((x) => ({ ...emptyForm(), underlying: editingId ? '' : x.underlying, kind: editingId ? 'CE' : x.kind }));
      setShown(new Set()); setTried(false); setPnl('');
    }
  };
  const id = (f: string) => `${mode}-${f}`;

  return (
    <form className={`tc-form ${mode}`} onSubmit={submit} noValidate data-plan-form={mode}>
      <div className="tc-grid">
        <F f="underlying" htmlFor={id('underlying')} label="Instrument" err={errOf('underlying')}>
          <input id={id('underlying')} className="field" list={id('instruments')} autoComplete="off" placeholder="NIFTY" value={v.underlying}
            onChange={(e) => pickUnderlying(e.target.value)} onBlur={() => touch('underlying')} />
          <datalist id={id('instruments')}>{d.instruments.map((i) => <option key={i} value={i} />)}</datalist>
        </F>
        <F f="kind" htmlFor={id('kind')} label="Type" err={errOf('kind')}>
          <select id={id('kind')} className="field" value={v.kind} onChange={(e) => { setKindTouched(true); set('kind', e.target.value); }}>
            {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </F>
        {(v.kind === 'CE' || v.kind === 'PE') && (
          <F f="strike" htmlFor={id('strike')} label="Strike" err={errOf('strike')}>
            <input id={id('strike')} className="field" inputMode="decimal" placeholder="24300" value={v.strike} onChange={(e) => set('strike', e.target.value)} onBlur={() => touch('strike')} />
          </F>
        )}
        <div className={`tc-f tc-f-side${errOf('side') ? ' bad' : ''}`} role="radiogroup" aria-label="Side">
          <span className="tc-fl">Side</span>
          <div className="tc-side">
            {(['buy', 'sell'] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={v.side === s} className={`tc-side-b ${s}${v.side === s ? ' on' : ''}`} onClick={() => { set('side', s); touch('side'); }}>
                {s === 'buy' ? 'Buy' : 'Sell'}
              </button>
            ))}
          </div>
          {errOf('side') && <small className="tc-ferr" data-field-error="side">{errOf('side')}</small>}
        </div>
        {mode === 'plan' && (
          <>
            <F f="entry" htmlFor={id('entry')} label="Entry ₹" err={errOf('entry')}>
              <input id={id('entry')} className="field" inputMode="decimal" placeholder="120" value={v.entry} onChange={(e) => set('entry', e.target.value)} onBlur={() => touch('entry')} />
            </F>
            <F f="sl" htmlFor={id('sl')} label="Stop-loss ₹" err={errOf('sl')}>
              <input id={id('sl')} className="field" inputMode="decimal" placeholder="90" value={v.sl} onChange={(e) => set('sl', e.target.value)} onBlur={() => touch('sl')} />
            </F>
            <F f="target" htmlFor={id('target')} label="Target ₹" err={errOf('target')}>
              <input id={id('target')} className="field" inputMode="decimal" placeholder="170" value={v.target} onChange={(e) => set('target', e.target.value)} onBlur={() => touch('target')} />
            </F>
          </>
        )}
        <F f="qty" htmlFor={id('qty')} label={v.kind !== 'EQ' && lot ? `Qty · lot size ${lot}` : 'Qty'} err={errOf('size')}>
          <input id={id('qty')} className="field" inputMode="numeric" placeholder={v.kind !== 'EQ' && lot ? String(lot) : '10'} value={v.qty} onChange={(e) => set('qty', e.target.value)} onBlur={() => touch('size')} />
        </F>
        {mode === 'plan' ? (
          <>
            <F f="time" htmlFor={id('time')} label="Time (optional)" err={errOf('time')}>
              <input id={id('time')} className="field" type="time" value={v.time} onChange={(e) => set('time', e.target.value)} />
            </F>
            <F f="note" htmlFor={id('note')} label="Your idea (optional)" err={errOf('note')}>
              <input id={id('note')} className="field" maxLength={200} placeholder="Why this trade" value={v.note} onChange={(e) => set('note', e.target.value)} />
            </F>
          </>
        ) : (
          <F f="pnl" htmlFor={id('pnl')} label="Result ₹">
            <input id={id('pnl')} className="field" inputMode="decimal" placeholder="-1200" value={pnl} onChange={(e) => setPnl(e.target.value)} />
          </F>
        )}
        <div className="tc-f tc-f-act">
          <span className="tc-fl" aria-hidden="true">&nbsp;</span>
          <div className="tc-act-row">
            <button type="submit" className="btn" disabled={busy}>{mode === 'journal' ? 'Log trade' : editingId ? 'Save changes' : 'Add trade'}</button>
            {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
          </div>
        </div>
      </div>

      {mode === 'plan' && parsed.ok && (
        <div className="tc-preview" data-desk-preview>
          <div className="tc-metrics">
            <span>Qty <b>{qty ?? '—'}</b></span>
            {nearest && <span data-nearest-expiry>Expiry <b>{expiryLabel(nearest.expiry)}</b> <small>nearest</small></span>}
            <span>Risk at SL <b>{preview?.loss_at_sl != null ? inr(preview.loss_at_sl, false) : 'No SL'}</b></span>
            <span>Reward at target <b>{reward != null ? inr(reward, false) : '—'}</b></span>
            <span>R:R <b>{ratio != null ? `1 : ${ratio.toFixed(1)}` : '—'}</b></span>
          </div>
          {preview && <Chips chips={preview.chips} />}
        </div>
      )}
    </form>
  );
}
