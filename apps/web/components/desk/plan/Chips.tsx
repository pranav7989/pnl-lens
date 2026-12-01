/**
 * @file  apps/web/components/desk/plan/Chips.tsx
 * @area  Pages
 * @what  Trade Check chips (✕ your rules and limits, ! / ✓ your history, i information) as a list, and the compact icon-and-count summary used in the plan table.
 */
import type { Chip } from '@pnl-lens/shared/plan/check';

export const MARK: Record<Chip['level'], string> = { block: '✕', caution: '!', strength: '✓', info: 'i' };

export function Chips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <ul className="tc-chips">
      {chips.map((c) => <li key={c.key} className={`tc-chip ${c.level}`} data-chip={c.level}><b aria-hidden="true">{MARK[c.level]}</b><span>{c.text}</span></li>)}
    </ul>
  );
}

/** "✕1 !1 ✓1", or "No flags" */
export function ChipCounts({ chips }: { chips: Chip[] }) {
  const n = (l: Chip['level']) => chips.filter((c) => c.level === l).length;
  const parts = (['block', 'caution', 'strength'] as const).filter((l) => n(l));
  if (!parts.length) return <span className="tc-cc none">{chips.length ? 'Info' : 'No flags'}</span>;
  return <span className="tc-cc">{parts.map((l) => <span key={l} className={`tc-cc-i ${l}`} aria-label={`${n(l)} ${l === 'block' ? 'rule' : l === 'caution' ? 'caution' : 'strength'}`}>{MARK[l]}{n(l)}</span>)}</span>;
}
