import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInsight } from '../hooks/useInsight.js';
import { formatDate } from '../utils/format.js';
import { issuePath, STATUSES, STATUS_LABEL } from '../utils/issue.js';
import Avatar from './Avatar.jsx';

const SECTIONS = [
  ['health', 'Health & forecast'],
  ['workload', 'Workload'],
  ['flow', 'Flow'],
  ['time', 'Time machine'],
];

const LEVEL_LABEL = { healthy: 'Healthy', 'at-risk': 'At risk', critical: 'Critical' };

const Loading = ({ state }) =>
  state.error ? <p className="error">{state.error}</p> : <p className="muted">Loading…</p>;

const IssueLink = ({ projectId, issue }) => (
  <Link to={issuePath(projectId, issue.key)} className="issue-key" title={issue.title}>
    {issue.key}
  </Link>
);

/* ---------- Sprint health ---------- */

export const HealthRing = ({ score, level }) => {
  const r = 38;
  const circ = 2 * Math.PI * r;
  return (
    <svg className={`health-ring health-${level}`} viewBox="0 0 100 100" role="img" aria-label={`Health score ${score} out of 100`}>
      <circle cx="50" cy="50" r={r} className="ring-track" />
      <circle
        cx="50"
        cy="50"
        r={r}
        className="ring-value"
        strokeDasharray={`${(score / 100) * circ} ${circ}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="55" textAnchor="middle" className="ring-text">{score}</text>
    </svg>
  );
};

const HealthCard = ({ health }) => {
  if (!health.data) return <Loading state={health} />;
  const h = health.data;
  if (!h.sprint) return <p className="muted">No active sprint. Start one from the Backlog tab to see its health.</p>;
  return (
    <div className="health">
      <HealthRing score={h.score} level={h.level} />
      <div className="health-body">
        <div className="health-title">
          <strong>{h.sprint.name}</strong>
          <span className={`pill pill-${h.level}`}>{LEVEL_LABEL[h.level]}</span>
        </div>
        <ul className="factors">
          {h.factors.map((f) => (
            <li key={f.id}>
              <span className="factor-label">{f.label}</span>
              <span className="factor-bar" aria-hidden="true">
                <span style={{ width: `${(f.penalty / f.max) * 100}%` }} className={f.penalty / f.max > 0.5 ? 'bad' : f.penalty ? 'warn' : ''} />
              </span>
              <span className="muted factor-detail">{f.detail}</span>
            </li>
          ))}
        </ul>
        {h.warnings.length > 0 ? (
          <ul className="warnings">
            {h.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">No warnings. This sprint is on track.</p>
        )}
      </div>
    </div>
  );
};

/* ---------- Forecast ---------- */

const RangeBar = ({ row, max }) => {
  const pos = (w) => `${Math.min(100, (w / max) * 100)}%`;
  return (
    <span className="range" aria-hidden="true">
      <span className="range-fill" style={{ left: pos(row.p50.weeks), width: `calc(${pos(row.p95.weeks)} - ${pos(row.p50.weeks)})` }} />
      <span className="range-mark" style={{ left: pos(row.p85.weeks) }} />
    </span>
  );
};

const ForecastCard = ({ forecast }) => {
  if (!forecast.data) return <Loading state={forecast} />;
  const f = forecast.data;
  if (!f.ready) return <p className="muted">{f.reason}</p>;
  const rows = [f.project, ...f.epics];
  const max = Math.max(1, ...rows.map((r) => r.p95.weeks));
  const peak = Math.max(1, ...f.throughput.weeks);
  return (
    <>
      <p>
        {f.project.remaining === 0 ? (
          <strong>Everything in the backlog is done.</strong>
        ) : (
          <>
            At the team's real pace of <strong>{f.throughput.average} issues a week</strong>, the {f.project.remaining} remaining
            issues are <strong>85% likely to be done by {formatDate(f.project.p85.date)}</strong> (half the simulations finish by{' '}
            {formatDate(f.project.p50.date)}).
          </>
        )}
      </p>
      <table className="forecast-table">
        <thead>
          <tr>
            <th>Scope</th>
            <th>Left</th>
            <th>50%</th>
            <th>85%</th>
            <th>95%</th>
            <th aria-label="Range" className="range-col" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key || 'all'}>
              <td>{r.key && <span className="issue-key">{r.key} </span>}{r.label}</td>
              <td>{r.remaining}/{r.total}</td>
              <td>{formatDate(r.p50.date)}</td>
              <td><strong>{formatDate(r.p85.date)}</strong></td>
              <td>{formatDate(r.p95.date)}</td>
              <td className="range-col"><RangeBar row={r} max={max} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="throughput" aria-label="Issues finished per week">
        {f.throughput.weeks.map((n, i) => (
          <span key={i} className="tp-bar" title={`${n} finished`} style={{ height: `${Math.max(2, (n / peak) * 100)}%` }} />
        ))}
      </div>
      <p className="muted small">
        Based on {f.throughput.weeks.length} weeks of finished issues, simulated 2,000 times. No estimates needed: the forecast
        resamples what the team actually delivered. Bar shows 50% to 95%, tick is 85%.
      </p>
    </>
  );
};

/* ---------- Workload ---------- */

const WorkloadCard = ({ projectId, workload, canEdit, onReassign }) => {
  if (!workload.data) return <Loading state={workload} />;
  const w = workload.data;
  const max = Math.max(1, ...w.people.map((p) => p.load));
  return (
    <>
      <p className="muted">Open work in {w.scope}. Load = open points, plus 3 per overdue issue, plus 2 for each item in flight beyond two.</p>
      <ul className="people">
        {w.people.map((p) => (
          <li key={p.user._id}>
            <Avatar user={p.user} size={28} />
            <span className="person-name">{p.user.name}</span>
            <span className="load-bar" aria-hidden="true">
              <span className={`load-${p.status}`} style={{ width: `${(p.load / max) * 100}%` }} />
            </span>
            <span className="person-meta">
              {p.openPoints} pts · {p.openIssues} open · {p.wip} in flight{p.overdue ? ` · ${p.overdue} overdue` : ''}
            </span>
            <span className={`pill pill-${p.status}`}>{p.status}</span>
          </li>
        ))}
      </ul>
      <h3 className="sub-h">Suggested rebalancing</h3>
      {w.suggestions.length === 0 ? (
        <p className="muted">Nobody is overloaded. No changes suggested.</p>
      ) : (
        <ul className="suggestions">
          {w.suggestions.map((s) => (
            <li key={s.issue._id}>
              <div>
                Move <IssueLink projectId={projectId} issue={s.issue} /> <em>{s.issue.title}</em> ({s.issue.points} pts) from{' '}
                <strong>{s.from.name}</strong> to <strong>{s.to.name}</strong>
                <div className="muted small">{s.reason}</div>
              </div>
              {canEdit && (
                <button className="btn-primary" onClick={() => onReassign(s.issue._id, s.to._id)}>Apply</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

/* ---------- Flow ---------- */

const W = 640;
const H = 200;
const PAD = { l: 36, r: 12, t: 10, b: 24 };

export const LeadTimeScatter = ({ points, p50, p85 }) => {
  if (!points.length) return <p className="muted">No issues finished in the last 90 days.</p>;
  const maxDays = Math.max(p85 * 1.15, ...points.map((p) => p.days), 1);
  const t0 = new Date(points[0].date).getTime();
  const t1 = Math.max(new Date(points[points.length - 1].date).getTime(), t0 + 86400000);
  const x = (d) => PAD.l + ((new Date(d).getTime() - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
  const y = (v) => H - PAD.b - (v / maxDays) * (H - PAD.t - PAD.b);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Lead time for finished issues">
      {[p50, p85].map((v, i) => (
        <g key={i}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className={i ? 'ref-85' : 'ref-50'} />
          <text x={W - PAD.r} y={y(v) - 3} textAnchor="end" className="axis">{i ? '85%' : '50%'} · {v}d</text>
        </g>
      ))}
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} className="grid" />
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="grid" />
      <text x={PAD.l - 4} y={PAD.t + 8} textAnchor="end" className="axis">{Math.round(maxDays)}d</text>
      <text x={PAD.l} y={H - 6} className="axis">{formatDate(points[0].date)}</text>
      <text x={W - PAD.r} y={H - 6} textAnchor="end" className="axis">{formatDate(points[points.length - 1].date)}</text>
      {points.map((p) => (
        <circle key={p._id} cx={x(p.date)} cy={y(p.days)} r="3.5" className={p.days > p85 ? 'dot dot-slow' : 'dot'}>
          <title>{`${p.key} ${p.title}: ${p.days} days`}</title>
        </circle>
      ))}
    </svg>
  );
};

export const FlowDiagram = ({ cfd }) => {
  const top = Math.max(1, ...cfd.map((d) => d.done + d.open));
  const x = (i) => PAD.l + (i / (cfd.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const area = (lower, upper) =>
    `${cfd.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(upper(d))}`).join('')}${[...cfd].reverse().map((d, i) => `L${x(cfd.length - 1 - i)},${y(lower(d))}`).join('')}Z`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumulative flow: finished and open issues per day">
      <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} className="grid" />
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} className="grid" />
      <path d={area(() => 0, (d) => d.done)} className="cfd-done" />
      <path d={area((d) => d.done, (d) => d.done + d.open)} className="cfd-open" />
      <text x={PAD.l - 4} y={PAD.t + 8} textAnchor="end" className="axis">{top}</text>
      <text x={PAD.l} y={H - 6} className="axis">{formatDate(cfd[0].date)}</text>
      <text x={W - PAD.r} y={H - 6} textAnchor="end" className="axis">{formatDate(cfd[cfd.length - 1].date)}</text>
    </svg>
  );
};

const FlowCard = ({ projectId, flow }) => {
  if (!flow.data) return <Loading state={flow} />;
  const f = flow.data;
  return (
    <>
      <div className="stats">
        <div className="stat"><span className="stat-label">Median lead time</span><strong className="stat-value">{f.leadTime.p50} d</strong><span className="muted stat-note">created to done</span></div>
        <div className="stat"><span className="stat-label">85th percentile</span><strong className="stat-value">{f.leadTime.p85} d</strong><span className="muted stat-note">"usually done within"</span></div>
        <div className="stat"><span className="stat-label">95th percentile</span><strong className="stat-value">{f.leadTime.p95} d</strong></div>
        <div className="stat"><span className="stat-label">In progress now</span><strong className="stat-value">{f.wip}</strong><span className="muted stat-note">work in progress</span></div>
      </div>
      <h3 className="sub-h">Lead time per finished issue (90 days)</h3>
      <LeadTimeScatter points={f.points} p50={f.leadTime.p50} p85={f.leadTime.p85} />
      <h3 className="sub-h">Cumulative flow (60 days)</h3>
      <FlowDiagram cfd={f.cfd} />
      <p className="muted small"><span className="swatch swatch-done" /> finished <span className="swatch swatch-open" /> open. A widening open band means work arrives faster than it finishes.</p>
      <h3 className="sub-h">Ageing work in flight</h3>
      {f.ageing.length === 0 ? (
        <p className="muted">Nothing is in progress.</p>
      ) : (
        <ul className="ageing">
          {f.ageing.map((a) => (
            <li key={a._id} className={a.stale ? 'stale' : ''}>
              <IssueLink projectId={projectId} issue={a} />
              <span className="ageing-title">{a.title}</span>
              <span className="muted">{a.assignee || 'Unassigned'}</span>
              <span className={`status status-${a.status}`}>{STATUS_LABEL[a.status]}</span>
              <strong>{a.days}d</strong>
              {a.stale && <span className="pill pill-critical">stale</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

/* ---------- Time machine ---------- */

const RANGE = 120;
const dateAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

const TimeMachine = ({ projectId }) => {
  const [ago, setAgo] = useState(14);
  const [playing, setPlaying] = useState(false);
  const date = dateAgo(ago);
  const snap = useInsight(`/insights/timetravel?project=${projectId}&date=${date}`);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setAgo((n) => {
        if (n <= 0) {
          setPlaying(false);
          return 0;
        }
        return n - 1;
      });
    }, 350);
    return () => clearInterval(timer);
  }, [playing]);

  const data = snap.data;
  const columns = useMemo(
    () => STATUSES.map((s) => ({ status: s, items: (data?.issues || []).filter((i) => i.status === s) })),
    [data]
  );
  return (
    <>
      <p className="muted">Drag the slider to see the board as it stood on any day. Press play to watch the work flow.</p>
      <div className="time-bar">
        <button
          className="btn-subtle"
          onClick={() => {
            if (!playing && ago === 0) setAgo(RANGE);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min="0"
          max={RANGE}
          value={RANGE - ago}
          aria-label="Date"
          onChange={(e) => {
            setPlaying(false);
            setAgo(RANGE - Number(e.target.value));
          }}
        />
        <strong className="time-date">{formatDate(date)}{ago === 0 ? ' (today)' : ''}</strong>
      </div>
      {!data ? (
        <Loading state={snap} />
      ) : (
        <div className="board time-board">
          {columns.map(({ status, items }) => (
            <section key={status} className="column" data-status={status}>
              <h3 className="column-title">{STATUS_LABEL[status]} <span className="count">{items.length}</span></h3>
              <ul className="time-list">
                {items.slice(0, 40).map((i) => (
                  <li key={i._id}>
                    <IssueLink projectId={projectId} issue={i} /> <span>{i.title}</span>
                  </li>
                ))}
                {items.length > 40 && <li className="muted">+{items.length - 40} more</li>}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
};

/* ---------- Page ---------- */

const InsightsView = ({ projectId, canEdit, refreshKey, onReassign }) => {
  const [section, setSection] = useState('health');
  const [version, setVersion] = useState(0);
  const health = useInsight(section === 'health' ? `/insights/health?project=${projectId}` : null, [refreshKey, version]);
  const forecast = useInsight(section === 'health' ? `/insights/forecast?project=${projectId}` : null, [refreshKey, version]);
  const workload = useInsight(section === 'workload' ? `/insights/workload?project=${projectId}` : null, [refreshKey, version]);
  const flow = useInsight(section === 'flow' ? `/insights/flow?project=${projectId}` : null, [refreshKey, version]);

  return (
    <div className="reports">
      <div className="reports-bar">
        <div className="segmented" role="group" aria-label="Insight">
          {SECTIONS.map(([id, label]) => (
            <button key={id} className={`seg${section === id ? ' seg-active' : ''}`} aria-pressed={section === id} onClick={() => setSection(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {section === 'health' && (
        <>
          <section className="report-card">
            <header className="report-head"><h2>Sprint health</h2><span className="muted">scored 0–100 from pace, scope creep, stuck, blocked and unassigned work</span></header>
            <HealthCard health={health} />
          </section>
          <section className="report-card">
            <header className="report-head"><h2>Delivery forecast</h2><span className="muted">when will it ship?</span></header>
            <ForecastCard forecast={forecast} />
          </section>
        </>
      )}
      {section === 'workload' && (
        <section className="report-card">
          <header className="report-head"><h2>Workload</h2></header>
          <WorkloadCard
            projectId={projectId}
            workload={workload}
            canEdit={canEdit}
            onReassign={async (issueId, userId) => {
              await onReassign(issueId, userId);
              setVersion((v) => v + 1);
            }}
          />
        </section>
      )}
      {section === 'flow' && (
        <section className="report-card">
          <header className="report-head"><h2>Flow metrics</h2></header>
          <FlowCard projectId={projectId} flow={flow} />
        </section>
      )}
      {section === 'time' && (
        <section className="report-card">
          <header className="report-head"><h2>Time machine</h2></header>
          <TimeMachine projectId={projectId} />
        </section>
      )}
    </div>
  );
};

export default InsightsView;
