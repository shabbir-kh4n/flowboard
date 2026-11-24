import React, { useState } from 'react';
import TypeIcon from './TypeIcon.jsx';
import Avatar from './Avatar.jsx';
import StatusLozenge from './StatusLozenge.jsx';

// One issue in a list. Issues with sub-tasks get a chevron that reveals them in place,
// so the parent > child > sub-child structure is visible without opening anything.
const IssueRow = ({ task, subs = [], parent = null, showPoints = false, onOpen }) => {
  const [open, setOpen] = useState(false);
  const doneSubs = subs.filter((s) => s.status === 'done').length;
  return (
    <div className="issue-row">
      <div className="issue-row-main">
        {subs.length > 0 ? (
          <button
            className="icon-btn"
            aria-label={open ? 'Hide sub-tasks' : 'Show sub-tasks'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? '▾' : '▸'}
          </button>
        ) : (
          <span className="icon-spacer" />
        )}
        <button className="child-row" onClick={() => onOpen(task._id)}>
          <TypeIcon type={task.type} />
          <span className="issue-key">{task.key}</span>
          <span className="child-title">{task.title}</span>
          {parent?.type === 'epic' && <span className="chip chip-epic" title={parent.title}>{parent.title}</span>}
          {subs.length > 0 && (
            <span className="lozenge" title="Sub-tasks done">
              {doneSubs}/{subs.length}
            </span>
          )}
          <StatusLozenge status={task.status} />
          {showPoints && <span className="points" title="Story points">{task.storyPoints ?? '–'}</span>}
          <Avatar user={task.assignee} size={20} />
        </button>
      </div>
      {open && subs.length > 0 && (
        <ul className="child-list nested">
          {subs.map((s) => (
            <li key={s._id}>
              <IssueRow task={s} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default IssueRow;
