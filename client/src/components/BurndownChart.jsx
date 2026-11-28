import React from 'react';

const W = 720;
const H = 300;
const M = { l: 48, r: 16, t: 16, b: 36 };
const PLOT_W = W - M.l - M.r;
const PLOT_H = H - M.t - M.b;

// Round the axis maximum up to a "nice" number and split it into ticks.
export const niceScale = (max, target = 5) => {
  if (max <= 0) return { max: 1, ticks: [0, 1] };
  const rough = max / target;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough);
  const top = Math.ceil(max / step) * step;
  return { max: top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
};

export const shortDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const round = (n) => Math.round(n * 10) / 10;

// Remaining work per day against the ideal line, with scope changes shown as a step line.
const BurndownChart = ({ data, unitLabel }) => {
  const { days, committed } = data;
  const n = days.length;
  const values = days.flatMap((d) => [d.ideal, d.scope, d.remaining]).filter((v) => v !== null);
  const { max, ticks } = niceScale(Math.max(committed, ...values));
  const x = (i) => M.l + (n === 1 ? PLOT_W / 2 : (i / (n - 1)) * PLOT_W);
  const y = (v) => M.t + PLOT_H - (v / max) * PLOT_H;

  // Polyline over consecutive non-null points; a gap (future days) ends the line.
  const line = (key) => {
    let path = '';
    let pen = false;
    days.forEach((d, i) => {
      if (d[key] === null) {
        pen = false;
        return;
      }
      path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`;
      pen = true;
    });
    return path;
  };

  const scopeChanged = days.some((d) => d.scope !== null && d.scope !== committed);
  const lastIdx = days.reduce((acc, d, i) => (d.remaining !== null ? i : acc), -1);
  const every = Math.ceil(n / 8);

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Burndown chart, ${unitLabel} remaining per day`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
          </g>
        ))}
        {days.map((d, i) =>
          i % every === 0 || i === n - 1 ? (
            <text key={d.date} x={x(i)} y={H - 12} textAnchor="middle" className="axis">{shortDate(d.date)}</text>
          ) : null
        )}
        <path d={line('ideal')} className="line-ideal" />
        {scopeChanged && <path d={line('scope')} className="line-scope" />}
        <path d={line('remaining')} className="line-remaining" />
        {lastIdx >= 0 && <circle cx={x(lastIdx)} cy={y(days[lastIdx].remaining)} r="4" className="dot-remaining" />}
        {days.map((d, i) => (
          <rect
            key={d.date}
            x={x(i) - PLOT_W / n / 2}
            y={M.t}
            width={PLOT_W / n}
            height={PLOT_H}
            fill="transparent"
          >
            <title>
              {d.remaining === null
                ? `${shortDate(d.date)} · ideal ${round(d.ideal)} ${unitLabel}`
                : `${shortDate(d.date)} · ${round(d.remaining)} ${unitLabel} remaining (ideal ${round(d.ideal)}, scope ${round(d.scope)})`}
            </title>
          </rect>
        ))}
      </svg>
      <figcaption className="legend">
        <span><i className="swatch swatch-remaining" /> Remaining</span>
        <span><i className="swatch swatch-ideal" /> Ideal</span>
        {scopeChanged && <span><i className="swatch swatch-scope" /> Total scope</span>}
        <span className="muted">Vertical axis: {unitLabel}</span>
      </figcaption>
    </figure>
  );
};

export default BurndownChart;
