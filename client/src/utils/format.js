// Formatting helpers used across the UI.

export const formatDate = (iso) => new Date(iso).toISOString().slice(0, 10);

export const capitalize = (text) =>
  (text ? text[0].toUpperCase() + text.slice(1) : '');

export const truncate = (text, max = 40) =>
  (text.length > max ? `${text.slice(0, max - 3)}...` : text);

export const pluralize = (count, word) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };

export const formatPriority = (priority) => PRIORITY_LABELS[priority] ?? 'Unknown';

export const formatStatus = (status) =>
  status.split('-').map((word) => capitalize(word)).join(' ');

export const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const formatDuration = (minutes) => {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const percent = (done, total) =>
  (total === 0 ? 0 : Math.round((done / total) * 100));

export const isOverdue = (dueDate, now = new Date()) => new Date(dueDate) < now;

export const daysUntil = (dueDate, now = new Date()) =>
  Math.ceil((new Date(dueDate) - now) / 86400000);
