import React from 'react';
import { formatPriority } from '../utils/format.js';

const COLORS = { low: '#1d7afc', medium: '#e56910', high: '#c9372c', urgent: '#c9372c' };

const PATHS = {
  urgent: 'M3 7l5-4 5 4M3 12l5-4 5 4',
  high: 'M3 10l5-5 5 5',
  medium: 'M3 6h10M3 10h10',
  low: 'M3 6l5 5 5-5',
};

const PriorityIcon = ({ priority }) => (
  <svg
    className="priority-icon"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke={COLORS[priority] || '#626f86'}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label={`${formatPriority(priority)} priority`}
  >
    <title>{formatPriority(priority)}</title>
    <path d={PATHS[priority] || PATHS.medium} />
  </svg>
);

export default PriorityIcon;
