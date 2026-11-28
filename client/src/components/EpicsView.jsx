import React, { useMemo, useState } from 'react';
import TypeIcon from './TypeIcon.jsx';
import IssueRow from './IssueRow.jsx';
import { percent, pluralize } from '../utils/format.js';

// Every epic with its progress and the issues under it; stories expand to show their sub-tasks.
const EpicsView = ({ tasks, canEdit, onOpen, onCreate }) => {
  const [collapsed, setCollapsed] = useState({});
  const epics = tasks.filter((t) => t.type === 'epic');
  const work = tasks.filter((t) => !['epic', 'subtask'].includes(t.type));
  const orphans = work.filter((t) => !t.parent);
  const subsOf = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => t.type === 'subtask' && t.parent && map.set(t.parent, [...(map.get(t.parent) || []), t]));
    return map;
  }, [tasks]);

  return (
    <div className="epics">
      <div className="epics-head">
        <p className="muted">{pluralize(epics.length, 'epic')}</p>
        {canEdit && (
          <button className="btn-primary" onClick={() => onCreate({ type: 'epic' })}>
            Create epic
          </button>
        )}
      </div>

      {epics.length === 0 && (
        <div className="empty">
          <h2>No epics yet</h2>
          <p className="muted">Epics group related stories, tasks and bugs into one big piece of work.</p>
        </div>
      )}

      {epics.map((epic) => {
        const items = work.filter((t) => t.parent === epic._id);
        const done = items.filter((t) => t.status === 'done').length;
        const pct = percent(done, items.length);
        const open = !collapsed[epic._id];
        return (
          <section key={epic._id} className="epic">
            <div className="epic-head">
              <button
                className="icon-btn"
                aria-label={open ? 'Collapse' : 'Expand'}
                onClick={() => setCollapsed({ ...collapsed, [epic._id]: open })}
              >
                {open ? '▾' : '▸'}
              </button>
              <button className="child-row epic-title" onClick={() => onOpen(epic._id)}>
                <TypeIcon type="epic" />
                <span className="issue-key">{epic.key}</span>
                <strong>{epic.title}</strong>
              </button>
              <div className="progress-wrap">
                <div className="progress">
                  <div className="progress-bar" style={{ width: `${pct}%` }} />
                </div>
                <span className="muted">{done}/{items.length} done</span>
              </div>
              {canEdit && (
                <button className="btn-subtle" onClick={() => onCreate({ type: 'story', parent: epic._id })}>
                  + Issue
                </button>
              )}
            </div>
            {open && (
              <ul className="child-list">
                {items.map((t) => (
                  <li key={t._id}><IssueRow task={t} subs={subsOf.get(t._id) || []} onOpen={onOpen} /></li>
                ))}
                {items.length === 0 && <li className="muted pad">No issues in this epic yet.</li>}
              </ul>
            )}
          </section>
        );
      })}

      {orphans.length > 0 && (
        <section className="epic">
          <div className="epic-head"><strong>Issues without an epic</strong></div>
          <ul className="child-list">
            {orphans.map((t) => (
              <li key={t._id}><IssueRow task={t} subs={subsOf.get(t._id) || []} onOpen={onOpen} /></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default EpicsView;
