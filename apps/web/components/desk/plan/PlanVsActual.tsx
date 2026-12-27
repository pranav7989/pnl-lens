/**
 * @file  apps/web/components/desk/plan/PlanVsActual.tsx
 * @area  Pages
 * @what  The Desk's "Plan vs actual" card: today's tiles (planned, taken, not in the plan, P&L on and off the plan, rules kept) and the last 30 days in one line.
 */
import { inr, tone, type Score } from './model';

export default function PlanVsActual({ score, history, time }: { score: Score | null; history: Score[]; time: string }) {
  const sum = (f: (h: Score) => number) => history.reduce((n, h) => n + f(h), 0);
  const kept = sum((h) => h.rules_kept), total = sum((h) => h.rules_total);
  return (
    <section className="panel pva" aria-labelledby="pva-h" data-desk-pva>
      <div className="rv-ph"><h3 id="pva-h">Plan vs actual</h3><small>{time >= '15:30' ? 'Today' : 'So far today'}{score?.source === 'tradebook' ? ' · from your tradebook' : ''}</small></div>
      {score ? (
        <div className="pva-tiles">
          <div><span>Planned</span><b>{score.planned}</b></div>
          <div><span>Taken</span><b>{score.taken}</b><small>{score.not_taken} not taken{score.unmarked ? ` · ${score.unmarked} not marked` : ''}</small></div>
          <div><span>Not in the plan</span><b>{score.off_plan}</b></div>
          <div><span>On-plan P&amp;L</span><b className={tone(score.on_plan_pnl)}>{inr(score.on_plan_pnl)}</b></div>
          <div><span>Off-plan P&amp;L</span><b className={tone(score.off_plan_pnl)}>{inr(score.off_plan_pnl)}</b></div>
          <div><span>Rules kept</span><b>{score.rules_total ? `${score.rules_kept}/${score.rules_total}` : '—'}</b><small>of the trades taken</small></div>
        </div>
      ) : <p className="muted small">Mark your trades taken or not taken to see today&apos;s plan vs actual.</p>}
      {history.length > 1 && (
        <p className="muted small pva-30" data-desk-pva-30>
          Last 30 days: {history.length} days planned · rules kept {total ? `${Math.round((kept / total) * 100)}%` : '—'} of trades taken · on-plan <b className={tone(sum((h) => h.on_plan_pnl))}>{inr(sum((h) => h.on_plan_pnl))}</b> · off-plan <b className={tone(sum((h) => h.off_plan_pnl))}>{inr(sum((h) => h.off_plan_pnl))}</b>
        </p>
      )}
    </section>
  );
}
