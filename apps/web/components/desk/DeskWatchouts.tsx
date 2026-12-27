/**
 * @file  apps/web/components/desk/DeskWatchouts.tsx
 * @area  Pages
 * @what  Desk "Your watch-outs" card (owner decision, 30 Nov): from the trader's latest report, its strongest behavioural traits, the costliest cluster pattern and a strength, in the report's own words, with a link to the report; and the plan / upload states.
 */
import Link from 'next/link';

export interface DeskProfileData {
  access: 'ok' | 'no_plan' | 'no_report';
  profile: null | {
    report: { id: string; name: string }; periodTo: string | null; checkedAgainst: string | null; unlockTime: string | null; nothingClear: string | null;
    watchouts: { kind: 'trait' | 'cluster' | 'strength'; tone: 'weak' | 'strong'; title: string; text: string; level?: string }[];
  };
}

export default function DeskWatchouts({ data }: { data: DeskProfileData }) {
  const p = data.profile;
  return (
    <section className="panel desk-wo" aria-labelledby="desk-wo-h" data-desk-watchouts>
      <div className="rv-ph"><h3 id="desk-wo-h">Your watch-outs</h3>
        {p && <small>From your report <Link href={`/report/${p.report.id}`}>{p.report.name}</Link>{p.checkedAgainst ? ` · ${p.checkedAgainst}` : ''} · <Link href="/upload">update</Link></small>}</div>
      {data.access === 'no_plan' ? (
        <p className="muted small" data-desk-wo-state="no_plan">Watch-outs from your own trades come with an active plan. <Link className="link" href="/pricing">See plans</Link></p>
      ) : data.access === 'no_report' ? (
        <p className="muted small" data-desk-wo-state="no_report"><Link className="link" href="/upload">Upload a statement</Link> to see your watch-outs.</p>
      ) : !p ? null : (
        <>
          {p.watchouts.length ? (
            <ul className="desk-wo-list">
              {p.watchouts.map((w) => (
                <li key={`${w.kind}-${w.title}`} data-kind={w.kind} data-tone={w.tone}>
                  <span className={`desk-wo-mark ${w.tone}`} aria-label={w.tone === 'weak' ? 'Caution' : 'Strength'}>{w.tone === 'weak' ? '!' : '✓'}</span>
                  <span><b className="desk-wo-title">{w.title}</b>{w.kind === 'trait' && w.level ? <small className="desk-wo-level"> {w.level}</small> : null}<span className="desk-wo-text">{w.text}</span></span>
                </li>
              ))}
            </ul>
          ) : <p className="muted small">{p.nothingClear}</p>}
          {p.unlockTime && <p className="muted small desk-wo-hint">{p.unlockTime}</p>}
        </>
      )}
      <p className="desk-wo-foot">From your own past trades, as in your report. Not a recommendation.</p>
    </section>
  );
}
