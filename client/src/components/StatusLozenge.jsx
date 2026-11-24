import React from 'react';
import { STATUS_LABEL } from '../utils/issue.js';

// Jira-style status label: grey To Do, blue In Progress, amber In Review, green Done.
const StatusLozenge = ({ status }) => (
  <span className={`status status-${status}`}>{STATUS_LABEL[status] || status}</span>
);

export default StatusLozenge;
