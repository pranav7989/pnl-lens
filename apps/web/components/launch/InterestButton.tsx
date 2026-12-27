/**
 * @file  apps/web/components/launch/InterestButton.tsx
 * @area  Launch
 * @what  "I'm interested" while login or payments are coming soon: one tap is counted (once per browser), then an optional email with a consent tick to be told when it opens.
 */
'use client';
import { useEffect, useState } from 'react';

type Kind = 'login' | 'payments';
const storeKey = (kind: Kind, plan?: string) => `pnl-interest:${kind}${plan ? ':' + plan : ''}`;
const remembered = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const remember = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window: fine */ } };
const regionOf = () => (typeof document !== 'undefined' && document.querySelector('[data-region]')?.getAttribute('data-region') === 'GLOBAL' ? 'GLOBAL' : 'IN');

async function send(body: object) {
  const r = await fetch('/api/v1/interest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}

/** `landing` uses the landing page's button style (lp-btn); otherwise the app's (btn). */
export default function InterestButton({ kind, plan, primary, region, landing }: { kind: Kind; plan?: string; primary?: boolean; region?: 'IN' | 'GLOBAL'; landing?: boolean }) {
  const btn = (main: boolean) => landing ? `lp-btn block ${main ? '' : 'ghost'}` : `btn btn-block ${main ? '' : 'ghost'}`;
  const key = storeKey(kind, plan);
  /** '' = not tapped yet · 'tapped' = counted · 'email' = email saved too */
  const [state, setState] = useState<'' | 'tapped' | 'email'>('');
  const [email, setEmail] = useState(''), [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const v = remembered(key); if (v === 'tapped' || v === 'email') setState(v); }, [key]);
  const base = { kind, ...(plan ? { plan } : {}), region: region || regionOf() };

  async function tap() {
    setBusy(true); setMsg('');
    const r = await send(base).catch(() => ({ ok: false, data: {} as any }));
    setBusy(false);
    if (!r.ok) { setMsg(r.data.message || 'Could not save that. Try again in a minute.'); return; }
    remember(key, 'tapped'); setState('tapped');
  }
  async function saveEmail(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const r = await send({ ...base, email, consent }).catch(() => ({ ok: false, data: {} as any }));
    setBusy(false);
    if (!r.ok) { setMsg(r.data.message || 'Could not save that. Try again in a minute.'); return; }
    remember(key, 'email'); setState('email');
  }

  if (!state) return <div className="interest">
    <button type="button" className={btn(!!primary)} onClick={tap} disabled={busy}>{busy ? 'Saving…' : 'I’m interested'}</button>
    {msg && <p className="muted small buy-note" role="alert">{msg}</p>}
  </div>;
  if (state === 'email') return <p className="muted small buy-note interest-done" role="status">Thanks. We’ll email you when it opens.</p>;
  return <form className="interest interest-email" onSubmit={saveEmail}>
    <p className="muted small buy-note" role="status">Thanks, noted. Want an email when it opens?</p>
    <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Your email" autoComplete="email" required maxLength={254} />
    <label className="tiny muted interest-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
      {' '}Email me when it opens. I agree to the <a className="link" href="/privacy">Privacy Policy</a>.</label>
    <button type="submit" className={btn(false)} disabled={busy || !consent || !email}>{busy ? 'Saving…' : 'Email me'}</button>
    {msg && <p className="muted small buy-note" role="alert">{msg}</p>}
  </form>;
}
