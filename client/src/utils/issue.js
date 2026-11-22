// Jira-style issue metadata shared by the UI.

export const ISSUE_TYPES = {
  epic: { label: 'Epic', color: '#904ee2' },
  story: { label: 'Story', color: '#1f845a' },
  task: { label: 'Task', color: '#1d7afc' },
  bug: { label: 'Bug', color: '#c9372c' },
  subtask: { label: 'Sub-task', color: '#2898bd' },
};

export const STATUSES = ['todo', 'in-progress', 'review', 'done'];

export const ROLES = { admin: 'Admin', member: 'Member', viewer: 'Viewer' };

export const canEditRole = (role) => role === 'admin' || role === 'member';

export const AVATAR_COLORS = ['#6e5dc6', '#1d7afc', '#1f845a', '#e56910', '#c9372c', '#2898bd', '#ae4787'];

export const colorFor = (text = '') => {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
};

// Epics a given issue rolls up to (sub-tasks roll up through their parent).
export const epicIdOf = (task, byId) => {
  if (task.type === 'epic') return task._id;
  const parent = task.parent && byId.get(task.parent);
  if (!parent) return null;
  return parent.type === 'epic' ? parent._id : parent.parent || null;
};

// ---- Labels ----

export const MAX_LABELS = 10;

// "Front End" -> "front-end". Labels are lowercase letters, digits and dashes, 2-24 characters.
export const normalizeLabel = (text) =>
  String(text ?? '')
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);

export const isValidLabel = (label) => /^[a-z0-9-]{2,24}$/.test(label);

// Every label used in a set of issues, most used first, so they can be suggested again.
export const labelsIn = (tasks) => {
  const counts = new Map();
  tasks.forEach((t) => (t.tags || []).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1)));
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
};

// ---- Status and hierarchy ----

export const STATUS_LABEL = { todo: 'To Do', 'in-progress': 'In Progress', review: 'In Review', done: 'Done' };

// Ancestors of an issue from the top down: for a sub-task that is [epic, story]. Guarded against cycles.
export const ancestorsOf = (task, byId) => {
  const chain = [];
  const seen = new Set([task._id]);
  let current = task.parent ? byId.get(task.parent) : null;
  while (current && !seen.has(current._id)) {
    chain.unshift(current);
    seen.add(current._id);
    current = current.parent ? byId.get(current.parent) : null;
  }
  return chain;
};

export const childrenOf = (task, tasks) => tasks.filter((t) => t.parent === task._id);

export const issuePath = (projectId, key) => `/projects/${projectId}/browse/${key}`;

// ---- Sprints ----

export const SPRINT_STATUS = { planned: 'Planned', active: 'Active', completed: 'Completed' };

export const toInputDate = (value) => (value ? String(value).slice(0, 10) : '');

export const isoDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

export const daysLeft = (endDate, now = new Date()) =>
  endDate ? Math.ceil((new Date(endDate) - now) / 86400000) : null;

// Story points on a set of issues (epics and unestimated issues count as 0).
export const sumPoints = (items) => items.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
