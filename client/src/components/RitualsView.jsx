import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInsight } from '../hooks/useInsight.js';
import { formatDate } from '../utils/format.js';
import { issuePath } from '../utils/issue.js';
import Avatar from './Avatar.jsx';

const SECTIONS = [
  ['standup', 'Stand-up'],
  ['retro', 'Sprint retro'],
  ['decisions', 'Decision log'],
];

const CopyButton = ({ text }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn-subtle"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? 'Copied' : 'Copy as text'}
    </button>
  );
};

const Standup = ({ projectId }) => {
  const [days, setDays] = useState(1);
  const state = useInsight(`/insights/standup?project=${projectId}&days=${days}`);
  const s = state.data;
  return (
    <>
      <header className="report-head">
        <h2>Daily stand-up</h2>
        <span className="rituals-controls">
          <select className="filter" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={1}>Last 24 hours</option>
            <option value={3}>Last 3 days</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
          {s && <CopyButton text={s.text} />}
        </span>
      </header>
      {!s ? (
        state.error ? <p className="error">{state.error}</p> : <p className="muted">Loading…</p>
      ) : (
        <div className="standup-grid">
          {s.sections.map((sec) => (
            <div key={sec.title} className="standup-col">
              <h3>{sec.title} <span className="count">{sec.items.length}</span></h3>
              <ul>
                {sec.items.slice(0, 12).map((i) => (
                  <li key={i._id}>
                    <Link to={issuePath(projectId, i.key)} className="issue-key">{i.key}</Link> {i.title}
                    <div className="muted small">{i.person}</div>
                  </li>
                ))}
                {sec.items.length === 0 && <li className="muted">Nothing</li>}
                {sec.items.length > 12 && <li className="muted">+{sec.items.length - 12} more</li>}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

const retroText = (r) =>
  [
    `Retro: ${r.sprint.name}`,
    `Delivered ${r.stats.completedPoints} of ${r.stats.scopePoints} pts (${Math.round(r.stats.rate * 100)}%), ${r.stats.carried} carried over`,
    '\nWent well',
    ...r.wentWell.map((x) => `- ${x}`),
    '\nTo improve',
    ...r.toImprove.map((x) => `- ${x}`),
    '\nActions',
    ...r.actions.map((x) => `- ${x}`),
  ].join('\n');

const Retro = ({ projectId, sprints }) => {
  const eligible = useMemo(
    () =>
      [...sprints.filter((s) => s.status === 'completed')].sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
        .concat(sprints.filter((s) => s.status === 'active')),
    [sprints]
  );
  const [chosen, setChosen] = useState('');
  const sprint = eligible.find((s) => s._id === chosen) || eligible[0];
  const state = useInsight(sprint ? `/insights/retro?sprint=${sprint._id}` : null);
  const r = state.data;
  return (
    <>
      <header className="report-head">
        <h2>Sprint retrospective</h2>
        <span className="rituals-controls">
          {eligible.length > 0 && (
            <select className="filter" aria-label="Sprint" value={sprint?._id || ''} onChange={(e) => setChosen(e.target.value)}>
              {eligible.map((s) => (
                <option key={s._id} value={s._id}>{s.name} ({s.status})</option>
              ))}
            </select>
          )}
          {r && <CopyButton text={retroText(r)} />}
        </span>
      </header>
      {!sprint && <p className="muted">Finish a sprint and a retrospective draft is written for you.</p>}
      {sprint && !r && (state.error ? <p className="error">{state.error}</p> : <p className="muted">Loading…</p>)}
      {r && (
        <>
          <div className="stats">
            <div className="stat"><span className="stat-label">Delivered</span><strong className="stat-value">{Math.round(r.stats.rate * 100)}%</strong><span className="muted stat-note">{r.stats.completedPoints} of {r.stats.scopePoints} pts</span></div>
            <div className="stat"><span className="stat-label">Committed</span><strong className="stat-value">{r.stats.committedPoints} pts</strong><span className="muted stat-note">at sprint start</span></div>
            <div className="stat"><span className="stat-label">Carried over</span><strong className="stat-value">{r.stats.carried}</strong><span className="muted stat-note">issues unfinished</span></div>
            <div className="stat"><span className="stat-label">Added mid-sprint</span><strong className="stat-value">{r.stats.addedMid}</strong></div>
          </div>
          <div className="retro-grid">
            <div className="retro-col retro-good"><h3>Went well</h3><ul>{r.wentWell.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div className="retro-col retro-bad"><h3>To improve</h3><ul>{r.toImprove.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div className="retro-col retro-act"><h3>Suggested actions</h3><ul>{r.actions.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <div className="retro-facts">
            {r.contributors.length > 0 && <p><strong>Top contributors:</strong> {r.contributors.map((c) => `${c.name} (${c.points})`).join(', ')}</p>}
            {r.biggest.length > 0 && (
              <p>
                <strong>Biggest wins:</strong>{' '}
                {r.biggest.map((b, i) => (
                  <React.Fragment key={b._id}>{i > 0 && ', '}<Link to={issuePath(projectId, b.key)} className="issue-key">{b.key}</Link> {b.title} ({b.points} pts)</React.Fragment>
                ))}
              </p>
            )}
            {r.slowest.length > 0 && (
              <p>
                <strong>Slowest to finish:</strong>{' '}
                {r.slowest.map((b, i) => (
                  <React.Fragment key={b._id}>{i > 0 && ', '}<Link to={issuePath(projectId, b.key)} className="issue-key">{b.key}</Link> ({b.days} days)</React.Fragment>
                ))}
              </p>
            )}
          </div>
        </>
      )}
    </>
  );
};

const Decisions = ({ projectId, refreshKey }) => {
  const state = useInsight(`/tasks/decisions?project=${projectId}`, [refreshKey]);
  const rows = state.data;
  return (
    <>
      <header className="report-head">
        <h2>Decision log</h2>
        <span className="muted">why things were decided, searchable per project. Add one from any issue page.</span>
      </header>
      {!rows ? (
        state.error ? <p className="error">{state.error}</p> : <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No decisions logged yet.</p>
      ) : (
        <ul className="decision-list">
          {rows.map((d) => (
            <li key={d._id}>
              <Avatar user={d.author} size={28} />
              <div>
                <strong>{d.text}</strong>
                {d.why && <p>{d.why}</p>}
                <span className="muted small">
                  {d.author?.name} · {formatDate(d.createdAt)} · <Link to={issuePath(projectId, d.issue.key)} className="issue-key">{d.issue.key}</Link> {d.issue.title}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

const RitualsView = ({ projectId, sprints, refreshKey }) => {
  const [section, setSection] = useState('standup');
  return (
    <div className="reports">
      <div className="reports-bar">
        <div className="segmented" role="group" aria-label="Ritual">
          {SECTIONS.map(([id, label]) => (
            <button key={id} className={`seg${section === id ? ' seg-active' : ''}`} aria-pressed={section === id} onClick={() => setSection(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <section className="report-card">
        {section === 'standup' && <Standup projectId={projectId} />}
        {section === 'retro' && <Retro projectId={projectId} sprints={sprints} />}
        {section === 'decisions' && <Decisions projectId={projectId} refreshKey={refreshKey} />}
      </section>
    </div>
  );
};

export default RitualsView;
