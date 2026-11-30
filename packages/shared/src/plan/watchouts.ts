/**
 * @file  packages/shared/src/plan/watchouts.ts
 * @area  Desk
 * @what  Desk watch-outs from the trader's latest report (owner decision, 30 Nov 2026): the strongest behavioural traits (name + what the report found), the costliest cluster pattern and a winning one, and one strength, in the report's own words, so the Desk says what the report says.
 */
/**
 * Only facts from the report: a trait's "now" line, a pattern's sentence, a strength. The report's "fix" and "why"
 * lines stay in the report. The Trade Check profile still powers the checks on each planned trade.
 */
export interface Watchout { kind: 'trait' | 'cluster' | 'strength'; tone: 'weak' | 'strong'; title: string; text: string; level?: string }

const LEVEL: Record<string, number> = { Strong: 3, Clear: 2, Emerging: 1 };
const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function watchoutsFromReport(report: any, max = { traits: 2 }): Watchout[] {
  const out: Watchout[] = [];
  const traits = [...(report?.behaviour?.traits ?? [])]
    .filter((t) => t?.name && t?.now)
    .sort((a, b) => (LEVEL[b.level] ?? 0) - (LEVEL[a.level] ?? 0) || Number(b.score ?? 0) - Number(a.score ?? 0));
  for (const t of traits.slice(0, max.traits)) out.push({ kind: 'trait', tone: 'weak', title: clean(t.name), text: clean(t.now), level: t.level });

  const patterns = (report?.patterns ?? []).filter((p: any) => p?.text && Number.isFinite(Number(p.impact)));
  // the costliest cluster (a losing streak is already a trait); a "Dimension — " prefix becomes the title
  const split = (p: any) => {
    const t = clean(p.text), m = /^([^—]{2,40}) — (.+)$/.exec(t);
    const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
    return m ? { title: m[1], text: cap(m[2]) } : { title: clean(p.dim) || 'Pattern', text: cap(t) };
  };
  const worst = [...patterns].filter((p: any) => Number(p.impact) > 0).sort((a: any, b: any) => Number(b.impact) - Number(a.impact));
  const w = worst.find((p: any) => p.dim !== 'Behaviour') ?? worst[0];
  if (w) out.push({ kind: 'cluster', tone: 'weak', ...split(w) });
  const best = patterns.filter((p: any) => Number(p.impact) < 0).sort((a: any, b: any) => Number(a.impact) - Number(b.impact))[0];
  if (best) out.push({ kind: 'cluster', tone: 'strong', ...split(best) });

  const strength = clean((report?.strengths ?? [])[0]);
  if (strength) out.push({ kind: 'strength', tone: 'strong', title: 'What’s working', text: strength });
  return out;
}
