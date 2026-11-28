import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useInsight } from '../hooks/useInsight.js';
import { issuePath, STATUS_LABEL } from '../utils/issue.js';

const NODE_W = 188;
const NODE_H = 46;
const GAP_X = 70;
const GAP_Y = 18;

const clip = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

// Lays nodes out in columns by dependency depth and returns positions plus the canvas size.
export const layoutGraph = (nodes) => {
  const columns = new Map();
  nodes.forEach((n) => columns.set(n.layer, [...(columns.get(n.layer) || []), n]));
  const positions = new Map();
  let rows = 0;
  [...columns.entries()].forEach(([layer, list]) => {
    list.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
    list.forEach((n, i) => positions.set(n._id, { x: 12 + layer * (NODE_W + GAP_X), y: 12 + i * (NODE_H + GAP_Y) }));
    rows = Math.max(rows, list.length);
  });
  const layers = columns.size ? Math.max(...columns.keys()) + 1 : 1;
  return {
    positions,
    width: 24 + layers * NODE_W + (layers - 1) * GAP_X,
    height: 24 + rows * NODE_H + Math.max(0, rows - 1) * GAP_Y,
  };
};

const DependencyGraph = ({ projectId, refreshKey }) => {
  const state = useInsight(`/insights/graph?project=${projectId}`, [refreshKey]);
  const g = state.data;
  const layout = useMemo(() => (g ? layoutGraph(g.nodes) : null), [g]);

  if (!g) return state.error ? <p className="error">{state.error}</p> : <p className="muted">Loading…</p>;
  if (g.nodes.length === 0) {
    return (
      <div className="empty">
        <h2>No dependencies yet</h2>
        <p className="muted">Open an issue and use "Blocked by" to say what must finish first. The graph, blockers and critical path appear here.</p>
      </div>
    );
  }
  const critical = new Set(g.critical);
  const criticalEdge = (e) => critical.has(e.from) && critical.has(e.to) && g.critical.indexOf(e.to) === g.critical.indexOf(e.from) + 1;
  const byId = new Map(g.nodes.map((n) => [n._id, n]));

  return (
    <div className="reports">
      <div className="stats">
        <div className="stat"><span className="stat-label">Linked issues</span><strong className="stat-value">{g.nodes.length}</strong></div>
        <div className="stat"><span className="stat-label">Blocked right now</span><strong className="stat-value">{g.blockedCount}</strong></div>
        <div className="stat"><span className="stat-label">Critical path</span><strong className="stat-value">{g.critical.length} issues</strong><span className="muted stat-note">longest chain still waiting</span></div>
        <div className="stat"><span className="stat-label">Biggest blocker</span><strong className="stat-value">{g.topBlockers[0]?.key || '–'}</strong>{g.topBlockers[0] && <span className="muted stat-note">holds up {g.topBlockers[0].waiting}</span>}</div>
      </div>

      <section className="report-card">
        <header className="report-head">
          <h2>Dependency graph</h2>
          <span className="muted"><span className="swatch swatch-crit" /> critical path <span className="swatch swatch-blocked" /> blocked now</span>
        </header>
        <div className="graph-scroll">
          <svg width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label="Issue dependency graph">
            <defs>
              <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L8 4L0 8z" className="arrow" />
              </marker>
              <marker id="arrow-crit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 0L8 4L0 8z" className="arrow-crit" />
              </marker>
            </defs>
            {g.edges.map((e) => {
              const a = layout.positions.get(e.from);
              const b = layout.positions.get(e.to);
              if (!a || !b) return null;
              const x1 = a.x + NODE_W;
              const y1 = a.y + NODE_H / 2;
              const x2 = b.x;
              const y2 = b.y + NODE_H / 2;
              const mid = (x1 + x2) / 2;
              const hot = criticalEdge(e);
              return (
                <path
                  key={`${e.from}-${e.to}`}
                  d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                  className={hot ? 'edge edge-crit' : 'edge'}
                  markerEnd={hot ? 'url(#arrow-crit)' : 'url(#arrow)'}
                />
              );
            })}
            {g.nodes.map((n) => {
              const p = layout.positions.get(n._id);
              const cls = `gnode gnode-${n.status}${critical.has(n._id) && n.status !== 'done' ? ' gnode-crit' : ''}${n.blockedNow ? ' gnode-blocked' : ''}`;
              return (
                <Link key={n._id} to={issuePath(projectId, n.key)}>
                  <g className={cls} transform={`translate(${p.x},${p.y})`}>
                    <title>{`${n.key} ${n.title} (${STATUS_LABEL[n.status]})${n.waiting ? `, ${n.waiting} waiting on it` : ''}`}</title>
                    <rect width={NODE_W} height={NODE_H} rx="4" />
                    <text x="10" y="18" className="gkey">{n.key}{n.waiting ? `  ·  holds up ${n.waiting}` : ''}</text>
                    <text x="10" y="35" className="gtitle">{clip(n.title, 28)}</text>
                  </g>
                </Link>
              );
            })}
          </svg>
        </div>
      </section>

      {g.topBlockers.length > 0 && (
        <section className="report-card">
          <header className="report-head"><h2>Unblock these first</h2><span className="muted">the issues holding up the most work</span></header>
          <ul className="ageing">
            {g.topBlockers.map((b) => (
              <li key={b._id}>
                <Link to={issuePath(projectId, b.key)} className="issue-key">{b.key}</Link>
                <span className="ageing-title">{b.title}</span>
                <span className={`status status-${b.status}`}>{STATUS_LABEL[b.status]}</span>
                <strong>{b.waiting} waiting</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="report-card">
        <header className="report-head"><h2>Critical path</h2><span className="muted">finish these in order</span></header>
        <ol className="critical-list">
          {g.critical.map((id) => {
            const n = byId.get(id);
            return (
              <li key={id}>
                <Link to={issuePath(projectId, n.key)} className="issue-key">{n.key}</Link> {n.title}{' '}
                <span className={`status status-${n.status}`}>{STATUS_LABEL[n.status]}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
};

export default DependencyGraph;
