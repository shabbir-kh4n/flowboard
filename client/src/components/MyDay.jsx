import React, { useMemo } from 'react';
import TypeIcon from './TypeIcon.jsx';
import PriorityIcon from './PriorityIcon.jsx';
import StatusLozenge from './StatusLozenge.jsx';
import { formatDate } from '../utils/format.js';
import { isBlocked } from '../utils/nl.js';

const RANK = { urgent: 0, high: 1, medium: 2, low: 3 };
const NEXT = {
  todo: ['in-progress', 'Start'],
  'in-progress': ['review', 'Send to review'],
  review: ['done', 'Mark done'],
};

const startOfToday = () => new Date(new Date().toISOString().slice(0, 10)).getTime();

// Ordering for "what should I do next": overdue first, then priority, then due date.
export const orderForFocus = (list) => {
  const today = startOfToday();
  const urgency = (t) => (t.dueDate && new Date(t.dueDate).getTime() < today ? -1 : 0);
  return [...list].sort(
    (a, b) =>
      urgency(a) - urgency(b) ||
      (RANK[a.priority] ?? 2) - (RANK[b.priority] ?? 2) ||
      (a.dueDate ? new Date(a.dueDate).getTime() : Infinity) - (b.dueDate ? new Date(b.dueDate).getTime() : Infinity)
  );
};

// One calm page for one person: only my issues, in the order to tackle them, one click to move each forward.
const MyDay = ({ tasks, userId, byId, canEdit, onUpdate, onOpen }) => {
  const mine = useMemo(() => tasks.filter((t) => t.type !== 'epic' && t.assignee?._id === userId), [tasks, userId]);
  const open = mine.filter((t) => t.status !== 'done');
  const blocked = orderForFocus(open.filter((t) => isBlocked(t, byId)));
  const ready = open.filter((t) => !isBlocked(t, byId));
  const flight = orderForFocus(ready.filter((t) => ['in-progress', 'review'].includes(t.status)));
  const next = orderForFocus(ready.filter((t) => t.status === 'todo' && t.sprint)).slice(0, 8);
  const today = startOfToday();
  const overdue = open.filter((t) => t.dueDate && new Date(t.dueDate).getTime() < today);
  const weekAgo = Date.now() - 7 * 86400000;
  const doneRecently = mine.filter((t) => t.status === 'done' && t.completedAt && new Date(t.completedAt).getTime() >= weekAgo);
  const focus = flight[0] || next[0];

  const row = (t) => {
    const step = NEXT[t.status];
    const late = t.dueDate && t.status !== 'done' && new Date(t.dueDate).getTime() < today;
    return (
      <li key={t._id} className="day-row">
        <TypeIcon type={t.type} />
        <button className="link-btn day-title" onClick={() => onOpen(t._id)}>
          <span className="issue-key">{t.key}</span> {t.title}
        </button>
        <PriorityIcon priority={t.priority} />
        {t.dueDate && <span className={`lozenge${late ? ' lozenge-red' : ''}`}>{formatDate(t.dueDate)}</span>}
        <StatusLozenge status={t.status} />
        {canEdit && step && !isBlocked(t, byId) && (
          <button className="btn-subtle" onClick={() => onUpdate(t._id, { status: step[0] })}>{step[1]}</button>
        )}
      </li>
    );
  };

  const group = (title, list, note) =>
    list.length > 0 && (
      <section className="report-card day-group">
        <header className="report-head"><h2>{title} <span className="count">{list.length}</span></h2>{note && <span className="muted">{note}</span>}</header>
        <ul className="day-list">{list.map(row)}</ul>
      </section>
    );

  return (
    <div className="reports">
      <section className="focus-card">
        {focus ? (
          <>
            <span className="muted">Focus on</span>
            <button className="link-btn focus-title" onClick={() => onOpen(focus._id)}>
              <TypeIcon type={focus.type} /> {focus.key} {focus.title}
            </button>
            <span className="muted">
              {overdue.length > 0 ? `${overdue.length} overdue · ` : ''}{flight.length} in flight · {next.length} up next · {doneRecently.length} finished this week
            </span>
          </>
        ) : (
          <span>{mine.length === 0 ? 'Nothing is assigned to you.' : 'Nothing left to do. Nice work.'}</span>
        )}
      </section>
      {group('In flight', flight, 'keep these moving')}
      {group('Up next', next, 'by overdue, priority and due date')}
      {group('Waiting on others', blocked, 'blocked by unfinished issues')}
    </div>
  );
};

export default MyDay;
