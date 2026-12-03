/**
 * @file  apps/web/components/desk/plan/model.ts
 * @area  Pages
 * @what  The Desk trade plan's data (GET /desk/context), the form's values and how they map to the shared validator, and small helpers (money, tone, the line as checkDay() needs it, quantity, risk/reward).
 */
import type { LineFields, ParsedLine } from '@pnl-lens/shared/plan/parse';
import type { CheckContextData, CheckResult } from '@pnl-lens/shared/plan/check';
import { outcomeOf, type Outcome } from '@pnl-lens/shared/plan/actuals';

export interface Line { id: number; position: number; raw_text: string; parsed: ParsedLine; check_result: CheckResult; decision: 'edited' | 'removed' | 'kept' | null; keep_reason: string | null; created_at: string; outcome: Outcome | null }
export interface Score { date: string; planned: number; taken: number; not_taken: number; unmarked: number; off_plan: number; on_plan_pnl: number; off_plan_pnl: number; rules_kept: number; rules_total: number; source: 'journal' | 'tradebook' }
export interface JournalTrade { id: number; raw_text: string; parsed: ParsedLine; pnl: number | null }
export interface Rule { id: number; kind: string; params: any; label: string }
export interface Suggestion { key: string; kind: string; params: any; label: string; why: string; needs?: 'amount' }
export interface DayLimitData { amount: number | null; source: 'manual' | 'sl_sum' | 'usual' | null; setAt: string | null; usual: number | null; slSum: number; linesWithSl: number }
export interface DeskPlanData {
  context: CheckContextData; lines: Line[]; checklist: { text: string; done: boolean }[]; rules: Rule[]; suggestions: Suggestion[];
  checkedAgainst: string | null; unlockTime: string | null; disclaimer: string;
  journal: JournalTrade[]; score: Score | null; history: Score[];
  limit: DayLimitData; riskPerTrade: number | null; noPlanToday: string; noSlForRisk: string; instruments: string[];
}

export type Kind = 'CE' | 'PE' | 'FUT' | 'EQ';
export interface FormValues { underlying: string; kind: Kind; strike: string; expiry: string; side: 'buy' | 'sell' | ''; entry: string; sl: string; target: string; lots: string; qty: string; time: string; note: string }
export const emptyForm = (): FormValues => ({ underlying: '', kind: 'CE', strike: '', expiry: '', side: '', entry: '', sl: '', target: '', lots: '', qty: '', time: '', note: '' });
export const INDEXES = new Set(['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX']);
const BSE = new Set(['SENSEX', 'BANKEX']);

/** the form -> what the shared validator and the API take; the form asks for the quantity only, no expiry or lots (owner, 3 Dec 2026):
 *  options and futures are checked against the nearest open expiry */
export const toFields = (v: FormValues): LineFields => ({
  underlying: v.underlying, kind: v.kind, strike: v.strike, expiry: null, side: v.side || null,
  entry: v.entry, sl: v.sl, target: v.target, lots: null, qty: v.qty, time: v.time || null, note: v.note || null,
});
/** a stored line back into the form (Edit); a line written in lots comes back as its quantity */
export const fromParsed = (p: ParsedLine, lots: Record<string, number> = {}): FormValues => ({
  underlying: p.underlying ?? '', kind: p.kind, strike: p.strike != null ? String(p.strike) : '', expiry: '', side: p.side ?? '',
  entry: p.entry != null ? String(p.entry) : '', sl: p.sl != null ? String(p.sl) : '', target: p.target != null ? String(p.target) : '',
  lots: '', qty: String(qtyOf(p, lots) ?? ''), time: p.time ?? '', note: p.note ?? '',
});

/** the open contracts for an instrument (futures: monthly), nearest first */
export function expiriesFor(d: DeskPlanData, underlying: string, kind: Kind) {
  const u = underlying.trim().toUpperCase(), ex = BSE.has(u) ? 'BSE' : 'NSE';
  return d.context.expiries.filter((e) => e.underlying === u && e.exchange === ex && e.expiry >= d.context.date && (kind !== 'FUT' || e.kind === 'monthly'))
    .sort((a, b) => (a.expiry < b.expiry ? -1 : 1));
}

export const inr = (x: number, sign = true) => `${sign && x < 0 ? '−' : sign && x > 0 ? '+' : ''}₹${Math.abs(Math.round(x)).toLocaleString('en-IN')}`;
export const tone = (x: number) => (x > 0 ? 'gain' : x < 0 ? 'loss' : '');
/** a line as checkDay() needs it (the same as the API: when it was written, taken at a loss) */
export const dayInput = (l: Line) => { const o = outcomeOf(l.outcome); return { parsed: l.parsed, removed: l.decision === 'removed', createdAt: new Date(l.created_at).toISOString(), lost: o.taken === true && (o.pnl ?? 0) < 0 }; };
export function qtyOf(p: ParsedLine, lots: Record<string, number>): number | null {
  if (p.qty != null) return p.qty;
  if (p.lots == null || !p.underlying) return null;
  const lot = p.kind === 'EQ' ? 1 : lots[p.underlying];
  return lot ? p.lots * lot : null;
}
/** reward : risk from the prices (null without an SL or a target) */
export const rr = (p: ParsedLine) => (p.entry != null && p.sl != null && p.target != null && p.entry !== p.sl ? Math.abs(p.target - p.entry) / Math.abs(p.entry - p.sl) : null);
