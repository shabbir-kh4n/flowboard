import React, { useMemo, useState } from 'react';
import PriorityIcon from './PriorityIcon.jsx';
import TypeIcon from './TypeIcon.jsx';
import Avatar from './Avatar.jsx';
import { formatDate, isOverdue } from '../utils/format.js';
import { STATUSES, STATUS_LABEL } from '../utils/issue.js';
import { isBlocked } from '../utils/nl.js';

const Card = ({ task, byId, subtasks, draggable, onOpen }) => {
  const overdue = task.dueDate && task.status !== 'done' && isOverdue(task.dueDate);
  const parent = task.parent ? byId.get(task.parent) : null;
  const doneSubs = subtasks.filter((s) => s.status === 'done').length;
  const blocked = isBlocked(task, byId);
  return (
    <li
      className="card"
      data-status={task.status}
      draggable={draggable}
      onClick={() => onOpen(task._id)}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task._id)}
    >
      <div className="card-title">{task.title}</div>
      {task.tags?.length > 0 && (
        <div className="card-labels">
          {task.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="tag">{tag}</span>
          ))}
          {task.tags.length > 3 && <span className="tag">+{task.tags.length - 3}</span>}
        </div>
      )}
      {parent && (
        <span className={`chip${parent.type === 'epic' ? ' chip-epic' : ''}`} title={parent.title}>
          {parent.type === 'epic' ? parent.title : `${parent.key} ${parent.title}`}
        </span>
      )}
      <div className="card-footer">
        <TypeIcon type={task.type} />
        <span className="issue-key">{task.key}</span>
        <PriorityIcon priority={task.priority} />
        {task.dueDate && (
          <span className={`lozenge${overdue ? ' lozenge-red' : ''}`}>{formatDate(task.dueDate)}</span>
        )}
        {blocked && <span className="lozenge lozenge-red" title="Waiting on an unfinished issue">Blocked</span>}
        {subtasks.length > 0 && (
          <span className="lozenge" title="Sub-tasks done">
            {doneSubs}/{subtasks.length}
          </span>
        )}
        <span className="card-assignee">
          <Avatar user={task.assignee} size={24} />
        </span>
      </div>
    </li>
  );
};

const Board = ({ tasks, allTasks, canEdit, onUpdate, onOpen, onCreate }) => {
  const [over, setOver] = useState(null);
  const byId = useMemo(() => new Map(allTasks.map((t) => [t._id, t])), [allTasks]);
  const subtasksOf = useMemo(() => {
    const map = new Map();
    allTasks.forEach((t) => {
      if (t.type === 'subtask' && t.parent) map.set(t.parent, [...(map.get(t.parent) || []), t]);
    });
    return map;
  }, [allTasks]);

  const handleDrop = (e, status) => {
    e.preventDefault();
    setOver(null);
    if (!canEdit) return;
    const id = e.dataTransfer.getData('text/plain');
    const task = byId.get(id);
    if (task && task.status !== status) onUpdate(id, { status });
  };

  return (
    <div className="board">
      {STATUSES.map((status) => {
        const items = tasks.filter((t) => t.status === status);
        return (
          <section
            key={status}
            data-status={status}
            className={`column${over === status ? ' column-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
            }}
            onDrop={(e) => handleDrop(e, status)}
          >
            <h3 className="column-title">
              {STATUS_LABEL[status]} <span className="count">{items.length}</span>
            </h3>
            <ul className="cards">
              {items.map((task) => (
                <Card
                  key={task._id}
                  task={task}
                  byId={byId}
                  subtasks={subtasksOf.get(task._id) || []}
                  draggable={canEdit}
                  onOpen={onOpen}
                />
              ))}
            </ul>
            {canEdit && (
              <button className="ghost-btn" onClick={() => onCreate({ status })}>
                + Create issue
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
};

export default Board;
