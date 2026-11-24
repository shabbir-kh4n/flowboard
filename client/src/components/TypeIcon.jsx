import React from 'react';
import { ISSUE_TYPES } from '../utils/issue.js';

const GLYPHS = {
  epic: 'M9 2L4 9h3l-1 5 5-7H8z',
  story: 'M5 3h6v10l-3-2-3 2z',
  task: 'M4.5 8.5l2.5 2.5 4.5-5',
  bug: 'M8 4a3 3 0 100 6 3 3 0 000-6z',
  subtask: 'M4 4v5h3M7 9h5M9 7l3 2-3 2',
};

const TypeIcon = ({ type, size = 16 }) => {
  const meta = ISSUE_TYPES[type] || ISSUE_TYPES.task;
  const filled = type === 'epic' || type === 'story' || type === 'bug';
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" role="img" aria-label={meta.label}>
      <title>{meta.label}</title>
      <rect width="16" height="16" rx="3" fill={meta.color} />
      <path
        d={GLYPHS[type] || GLYPHS.task}
        fill={filled ? '#fff' : 'none'}
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default TypeIcon;
