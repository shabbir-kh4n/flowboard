import React from 'react';
import { niceScale } from './BurndownChart.jsx';
import { truncate } from '../utils/format.js';

const W = 720;
const H = 300;
const M = { l: 48, r: 16, t: 24, b: 40 };
const PLOT_W = W - M.l - M.r;
const PLOT_H = H - M.t - M.b;

// Committed vs completed per finished sprint, with the rolling average as a dashed line.
const VelocityChart = ({ sprints, unit, average }) => {
  const key = unit === 'issues' ? 'Issues' : 'Points';
  const rows = sprints.map((s) => ({
    name: s.name,
    committed: s[`committed${key}`],
    completed: s[`completed${key}`],
  }));
  const { max, ticks } = niceScale(Math.max(1, average, ...rows.flatMap((r) => [r.committed, r.completed])));
  const group = PLOT_W / rows.length;
  const barW = Math.min(36, group * 0.32);
  const y = (v) => M.t + PLOT_H - (v / max) * PLOT_H;
  const unitLabel = unit === 'issues' ? 'issues' : 'pts';

  const Bar = ({ cx, value, cls, label }) => (
    <g>
      <rect x={cx - barW / 2} y={y(value)} width={barW} height={Math.max(M.t + PLOT_H - y(value), 0)} className={cls} rx="2">
        <title>{`${label}: ${value} ${unitLabel}`}</title>
      </rect>
      <text x={cx} y={y(value) - 5} textAnchor="middle" className="bar-label">{value}</text>
    </g>
  );

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Velocity chart, ${unitLabel} per sprint`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cx = M.l + group * i + group / 2;
          return (
            <g key={`${r.name}-${i}`}>
              <Bar cx={cx - barW / 2 - 2} value={r.committed} cls="bar-committed" label="Committed" />
              <Bar cx={cx + barW / 2 + 2} value={r.completed} cls="bar-completed" label="Completed" />
              <text x={cx} y={H - 16} textAnchor="middle" className="axis">{truncate(r.name, 14)}</text>
            </g>
          );
        })}
        {average > 0 && (
          <g>
            <line x1={M.l} x2={W - M.r} y1={y(average)} y2={y(average)} className="line-average" />
            <text x={W - M.r} y={y(average) - 5} textAnchor="end" className="axis">avg {average}</text>
          </g>
        )}
      </svg>
      <figcaption className="legend">
        <span><i className="swatch swatch-committed" /> Committed</span>
        <span><i className="swatch swatch-completed" /> Completed</span>
        <span><i className="swatch swatch-average" /> Average</span>
      </figcaption>
    </figure>
  );
};

export default VelocityChart;
