import React from 'react';
import { formatDate, formatPriority, formatStatus, isOverdue, daysUntil, pluralize } from '../utils/format.js';

const STATUSES = ['todo', 'in-progress', 'review', 'done'];

const TaskList = ({ tasks, onUpdate, onRemove }) => {
  if (tasks.length === 0) return <p>Nothing to do yet - add your first task above.</p>;

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <li
          key={task._id}
          className={`task task-${task.status}${
            task.dueDate && task.status !== 'done' && isOverdue(task.dueDate) ? ' overdue' : ''
          }`}
        >
          <div>
            <strong>{task.title}</strong>
            <small>
              {formatPriority(task.priority)}
              {task.dueDate
                ? ` - due ${formatDate(task.dueDate)} (${pluralize(Math.max(daysUntil(task.dueDate), 0), 'day')} left)`
                : ''}
            </small>
          </div>
          <select value={task.status} onChange={(e) => onUpdate(task._id, { status: e.target.value })}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{formatStatus(s)}</option>
            ))}
          </select>
          <button onClick={() => onRemove(task._id)}>Delete</button>
        </li>
      ))}
    </ul>
  );
};

export default TaskList;
