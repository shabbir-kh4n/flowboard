import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import BurndownChart from './BurndownChart.jsx';
import VelocityChart from './VelocityChart.jsx';
import { formatDate } from '../utils/format.js';

const UNITS = [
  ['points', 'Story points'],
  ['issues', 'Issue count'],
];

const Stat = ({ label, value, note }) => (
  <div className="stat">
    <span className="stat-label">{label}</span>
    <strong className="stat-value">{value}</strong>
    {note && <span className="muted stat-note">{note}</span>}
  </div>
);

// Sprint reports: burndown for one sprint and velocity across finished sprints.
// `refreshKey` changes whenever issues change, so the live burndown stays current.
const ReportsView = ({ projectId, sprints, refreshKey }) => {
  const [unit, setUnit] = useState('points');
  const [sprintId, setSprintId] = useState('');
  const [burndown, setBurndown] = useState(null);
  const [velocity, setVelocity] = useState(null);
  const [error, setError] = useState('');

  const eligible = useMemo(() => {
    const active = sprints.filter((s) => s.status === 'active');
    const finished = sprints
      .filter((s) => s.status === 'completed')
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
    return [...active, ...finished];
  }, [sprints]);
  const finishedCount = sprints.filter((s) => s.status === 'completed').length;
  const selected = eligible.find((s) => s._id === sprintId) || eligible[0];

  useEffect(() => {
    setVelocity(null);
    api.get(`/reports/velocity?project=${projectId}`).then(setVelocity).catch((e) => setError(e.message));
  }, [projectId, finishedCount]);

  useEffect(() => {
    if (!selected) return setBurndown(null);
    let cancelled = false;
    api
      .get(`/reports/burndown?sprint=${selected._id}`)
      .then((data) => !cancelled && (setBurndown(data), setError('')))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [selected?._id, selected?.status, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const series = burndown?.[unit];
  const unitLabel = unit === 'issues' ? 'issues' : 'pts';
  const added = series ? series.scope - series.committed : 0;

  return (
    <div className="reports">
      {error && <p className="error banner">{error}</p>}
      <div className="reports-bar">
        <div className="segmented" role="group" aria-label="Measure by">
          {UNITS.map(([value, label]) => (
            <button
              key={value}
              className={`seg${unit === value ? ' seg-active' : ''}`}
              aria-pressed={unit === value}
              onClick={() => setUnit(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <section className="report-card">
        <header className="report-head">
          <h2>Burndown</h2>
          {eligible.length > 0 && (
            <select
              className="filter"
              aria-label="Sprint"
              value={selected?._id || ''}
              onChange={(e) => setSprintId(e.target.value)}
            >
              {eligible.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>
          )}
        </header>

        {!selected && (
          <p className="muted report-empty">
            Start a sprint from the Backlog tab to see its burndown. It shows the work left each day against the ideal pace.
          </p>
        )}
        {selected && series && (
          <>
            <p className="muted">
              {burndown.sprint.startDate && `${formatDate(burndown.sprint.startDate)} – ${formatDate(burndown.sprint.endDate)}`}
              {burndown.sprint.goal && ` · Goal: ${burndown.sprint.goal}`}
            </p>
            <div className="stats">
              <Stat label="Committed at start" value={`${series.committed} ${unitLabel}`} />
              <Stat
                label="Total scope"
                value={`${series.scope} ${unitLabel}`}
                note={added !== 0 ? `${added > 0 ? '+' : ''}${added} since start` : 'unchanged'}
              />
              <Stat label="Completed" value={`${series.completed} ${unitLabel}`} />
              <Stat label="Remaining" value={`${series.remaining} ${unitLabel}`} />
            </div>
            {series.scope === 0 ? (
              <p className="muted report-empty">
                {unit === 'points'
                  ? 'No story points in this sprint yet. Add estimates to issues, or switch to issue count.'
                  : 'This sprint has no issues.'}
              </p>
            ) : (
              <BurndownChart data={series} unitLabel={unitLabel} />
            )}
          </>
        )}
      </section>

      <section className="report-card">
        <header className="report-head">
          <h2>Velocity</h2>
          {velocity?.sprints.length > 0 && (
            <span className="muted">
              Average {unit === 'issues' ? velocity.averageIssues : velocity.averagePoints} {unitLabel} per sprint
              {` over the last ${velocity.averagedOver}`}
            </span>
          )}
        </header>
        {velocity && velocity.sprints.length > 0 ? (
          <VelocityChart
            sprints={velocity.sprints}
            unit={unit}
            average={unit === 'issues' ? velocity.averageIssues : velocity.averagePoints}
          />
        ) : (
          <p className="muted report-empty">
            {velocity ? 'Complete a sprint to see how much work your team finishes each time.' : 'Loading…'}
          </p>
        )}
      </section>
    </div>
  );
};

export default ReportsView;
