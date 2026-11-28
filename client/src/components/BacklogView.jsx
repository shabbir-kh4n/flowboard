import React, { useMemo, useState } from 'react';
import IssueRow from './IssueRow.jsx';
import { SprintModal, CompleteSprintModal } from './SprintModals.jsx';
import { formatDate, pluralize } from '../utils/format.js';
import { SPRINT_STATUS, daysLeft, sumPoints } from '../utils/issue.js';

// Draggable wrapper: the row itself (with expandable sub-tasks) is shared with the Epics view.
const Row = ({ task, parent, subs, canEdit, onOpen }) => (
  <li
    className="backlog-row"
    draggable={canEdit}
    onDragStart={(e) => e.dataTransfer.setData('text/plain', task._id)}
  >
    <IssueRow task={task} subs={subs} parent={parent} showPoints onOpen={onOpen} />
  </li>
);

// A drop target holding the issues of one sprint (or the backlog when `sprint` is null).
const Section = ({ sprint, issues, byId, subsOf, canEdit, dragOver, setDragOver, onDropIssue, onOpen, onCreate, actions }) => {
  const key = sprint?._id || 'backlog';
  const left = sprint?.status === 'active' ? daysLeft(sprint.endDate) : null;
  return (
    <section
      className={`sprint${dragOver === key ? ' sprint-over' : ''}`}
      onDragOver={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        setDragOver(key);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragOver(null)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(null);
        if (canEdit) onDropIssue(e.dataTransfer.getData('text/plain'), sprint?._id || null);
      }}
    >
      <header className="sprint-head">
        <div className="sprint-title">
          <strong>{sprint ? sprint.name : 'Backlog'}</strong>
          {sprint && (
            <span className={`lozenge${sprint.status === 'active' ? ' lozenge-green' : ''}`}>
              {SPRINT_STATUS[sprint.status]}
            </span>
          )}
          {sprint?.startDate && (
            <span className="muted">
              {formatDate(sprint.startDate)} – {sprint.endDate ? formatDate(sprint.endDate) : '…'}
              {left !== null && ` · ${left >= 0 ? `${left} days left` : `${-left} days overdue`}`}
            </span>
          )}
          <span className="muted">
            {pluralize(issues.length, 'issue')} · {sumPoints(issues)} pts
          </span>
        </div>
        <div className="sprint-actions">{actions}</div>
      </header>
      {sprint?.goal && <p className="sprint-goal muted">Goal: {sprint.goal}</p>}
      <ul className="child-list">
        {issues.map((t) => (
          <Row
            key={t._id}
            task={t}
            parent={t.parent ? byId.get(t.parent) : null}
            subs={subsOf.get(t._id) || []}
            canEdit={canEdit}
            onOpen={onOpen}
          />
        ))}
        {issues.length === 0 && (
          <li className="sprint-empty muted">
            {sprint ? 'Drag issues here to plan this sprint.' : 'Your backlog is empty.'}
          </li>
        )}
      </ul>
      {canEdit && (
        <button className="ghost-btn" onClick={() => onCreate({ sprint: sprint?._id || '' })}>
          + Create issue
        </button>
      )}
    </section>
  );
};

// Scrum planning: sprints on top, the unplanned backlog below, drag issues between them.
const BacklogView = ({ tasks, sprints, canEdit, sprintApi, onMoveIssue, onReloadTasks, onOpen, onCreate }) => {
  const [dragOver, setDragOver] = useState(null);
  const [modal, setModal] = useState(null); // { type: 'create' | 'edit' | 'start' | 'complete', sprint }
  const [error, setError] = useState('');

  const byId = useMemo(() => new Map(tasks.map((t) => [t._id, t])), [tasks]);
  const work = tasks.filter((t) => !['epic', 'subtask'].includes(t.type));
  const subsOf = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => t.type === 'subtask' && t.parent && map.set(t.parent, [...(map.get(t.parent) || []), t]));
    return map;
  }, [tasks]);

  const active = sprints.find((s) => s.status === 'active');
  const planned = sprints.filter((s) => s.status === 'planned');
  const completed = sprints.filter((s) => s.status === 'completed');
  const openSprints = [...(active ? [active] : []), ...planned];

  const run = async (fn) => {
    try {
      setError('');
      await fn();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = (sprint) =>
    run(async () => {
      if (!window.confirm(`Delete "${sprint.name}"? Its issues return to the backlog.`)) return;
      await sprintApi.removeSprint(sprint._id);
      await onReloadTasks();
    });

  const shared = { byId, subsOf, canEdit, dragOver, setDragOver, onOpen, onCreate };
  const onDropIssue = (id, sprintId) => {
    const task = byId.get(id);
    if (task && (task.sprint || null) !== sprintId) run(() => onMoveIssue(id, sprintId));
  };

  const actionsFor = (sprint) =>
    canEdit && (
      <>
        {sprint.status === 'planned' && (
          <button className="btn-subtle" disabled={Boolean(active)} title={active ? 'Complete the active sprint first' : ''} onClick={() => setModal({ type: 'start', sprint })}>
            Start sprint
          </button>
        )}
        {sprint.status === 'active' && (
          <button className="btn-subtle" onClick={() => setModal({ type: 'complete', sprint })}>Complete sprint</button>
        )}
        <button className="btn-subtle" onClick={() => setModal({ type: 'edit', sprint })}>Edit</button>
        <button className="btn-subtle" onClick={() => remove(sprint)}>Delete</button>
      </>
    );

  return (
    <div className="backlog">
      {error && <p className="error banner">{error}</p>}
      {canEdit && (
        <div className="epics-head">
          <p className="muted">Plan work into sprints, then start one to see it on the board.</p>
          <button className="btn-primary" onClick={() => setModal({ type: 'create' })}>Create sprint</button>
        </div>
      )}

      {openSprints.map((sprint) => (
        <Section
          key={sprint._id}
          sprint={sprint}
          issues={work.filter((t) => t.sprint === sprint._id)}
          actions={actionsFor(sprint)}
          onDropIssue={onDropIssue}
          {...shared}
        />
      ))}
      <Section
        sprint={null}
        issues={work.filter((t) => !t.sprint)}
        onDropIssue={onDropIssue}
        {...shared}
      />

      {completed.length > 0 && (
        <details className="completed">
          <summary>Completed sprints ({completed.length})</summary>
          <ul>
            {completed.map((s) => {
              const items = work.filter((t) => t.sprint === s._id);
              return (
                <li key={s._id}>
                  <strong>{s.name}</strong>{' '}
                  <span className="muted">
                    {s.completedAt && `finished ${formatDate(s.completedAt)} · `}
                    {items.length} issues · {sumPoints(items)} pts delivered
                  </span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {modal?.type === 'create' && (
        <SprintModal mode="create" onSubmit={sprintApi.createSprint} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'edit' && (
        <SprintModal
          mode="edit"
          sprint={modal.sprint}
          onSubmit={(data) => sprintApi.updateSprint(modal.sprint._id, data)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'start' && (
        <SprintModal
          mode="start"
          sprint={modal.sprint}
          onSubmit={(data) => sprintApi.startSprint(modal.sprint._id, data)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'complete' && (
        <CompleteSprintModal
          sprint={modal.sprint}
          issues={tasks.filter((t) => t.sprint === modal.sprint._id && t.type !== 'epic')}
          plannedSprints={planned}
          onSubmit={async (moveTo) => {
            await sprintApi.completeSprint(modal.sprint._id, moveTo);
            await onReloadTasks();
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
};

export default BacklogView;
