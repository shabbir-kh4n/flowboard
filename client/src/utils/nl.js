// Plain-language helpers: "bug login fails on Safari, high, assign Meera, label auth" becomes an issue,
// and "my overdue bugs this week" becomes a filter. Rule based, so it is fast, offline and predictable.
import { normalizeLabel, isValidLabel } from './issue.js';

const DAY = 86400000;
const PRIORITIES = ['urgent', 'high', 'medium', 'low'];
const TYPES = { bug: 'bug', bugs: 'bug', story: 'story', stories: 'story', task: 'task', tasks: 'task', subtask: 'subtask', 'sub-task': 'subtask' };
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const isoDay = (d) => new Date(d).toISOString().slice(0, 10);

// Resolves "Meera" or "meera iyer" to a member by first name or full name, only when it is unambiguous.
export const findMember = (name, members) => {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return null;
  const list = members.map((m) => m.user || m);
  const exact = list.filter((u) => u.name.toLowerCase() === n);
  if (exact.length === 1) return exact[0];
  const starts = list.filter((u) => u.name.toLowerCase().split(/\s+/).some((part) => part === n) || u.name.toLowerCase().startsWith(n));
  return starts.length === 1 ? starts[0] : null;
};

// Turns a phrase like "friday", "tomorrow" or "in 3 days" into YYYY-MM-DD, or null.
export const parseWhen = (phrase, now = new Date()) => {
  const p = String(phrase || '').trim().toLowerCase();
  const base = new Date(`${isoDay(now)}T00:00:00Z`).getTime();
  if (p === 'today') return isoDay(base);
  if (p === 'tomorrow') return isoDay(base + DAY);
  if (p === 'next week') return isoDay(base + 7 * DAY);
  const inDays = p.match(/^in (\d{1,3}) days?$/);
  if (inDays) return isoDay(base + Number(inDays[1]) * DAY);
  const wd = WEEKDAYS.indexOf(p);
  if (wd !== -1) {
    const diff = (wd - new Date(base).getUTCDay() + 7) % 7 || 7;
    return isoDay(base + diff * DAY);
  }
  return null;
};

const WHEN = '(today|tomorrow|next week|in \\d{1,3} days?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)';

export const parseQuickCreate = (input, { members = [], now = new Date() } = {}) => {
  const result = { title: '', type: null, priority: null, assignee: null, tags: [], storyPoints: null, dueDate: null, recognised: [] };
  const note = (kind, label) => result.recognised.push({ kind, label });
  let segments = String(input || '').split(',').map((s) => s.trim()).filter(Boolean);

  segments = segments
    .map((seg) => {
      let s = seg;
      let m;
      // Whole-segment shortcuts: ", high," ", tomorrow,"
      if (PRIORITIES.includes(s.toLowerCase()) && !result.priority) {
        result.priority = s.toLowerCase();
        note('priority', result.priority);
        return '';
      }
      if (parseWhen(s, now) && !result.dueDate) {
        result.dueDate = parseWhen(s, now);
        note('due', result.dueDate);
        return '';
      }
      if ((m = s.match(/(?:\bassign(?:ed)?(?: to)?\s+|@)([A-Za-z][\w-]*(?:\s+[A-Za-z][\w-]*)?)/i)) && !result.assignee) {
        // Try the two-word name first, then the first word alone.
        const words = m[1].split(/\s+/);
        const user = findMember(words.join(' '), members) || (words.length > 1 ? findMember(words[0], members) : null);
        if (user) {
          result.assignee = user._id;
          note('assignee', user.name);
          const used = findMember(words.join(' '), members) ? m[0] : m[0].replace(new RegExp(`\\s+${words[1]}$`, 'i'), '');
          s = s.replace(used, ' ');
        }
      }
      while ((m = s.match(/(?:\blabels?\s+|\btags?\s+|#)([a-z0-9][a-z0-9-]*)/i))) {
        const label = normalizeLabel(m[1]);
        if (isValidLabel(label) && !result.tags.includes(label)) {
          result.tags.push(label);
          note('label', label);
        }
        s = s.replace(m[0], ' ');
      }
      if ((m = s.match(/\b(\d{1,3})\s*(?:story\s*points?|points?|pts?|sp)\b/i)) && result.storyPoints === null) {
        result.storyPoints = Math.min(100, Number(m[1]));
        note('points', `${result.storyPoints} pts`);
        s = s.replace(m[0], ' ');
      }
      if ((m = s.match(/\b(?:priority\s+(urgent|high|medium|low)|(urgent|high|medium|low)\s+priority)\b|(?:^|\s)!(urgent|high|medium|low)\b/i)) && !result.priority) {
        result.priority = (m[1] || m[2] || m[3]).toLowerCase();
        note('priority', result.priority);
        s = s.replace(m[0], ' ');
      }
      if ((m = s.match(new RegExp(`\\bdue\\s+${WHEN}\\b`, 'i'))) && !result.dueDate) {
        const date = parseWhen(m[1], now);
        if (date) {
          result.dueDate = date;
          note('due', date);
          s = s.replace(m[0], ' ');
        }
      }
      return s.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean);

  // A leading type word ("bug login fails", "story: export csv") sets the type.
  if (segments[0]) {
    const m = segments[0].match(/^(bug|story|task|sub-?task)\b[:\s-]*/i);
    if (m && segments[0].length > m[0].length) {
      result.type = TYPES[m[1].toLowerCase().replace('sub-task', 'subtask')] || TYPES[m[1].toLowerCase()];
      note('type', result.type);
      segments[0] = segments[0].slice(m[0].length).trim();
    }
  }
  result.title = segments.join(', ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '').slice(0, 120);
  return result;
};

/* ---------- smart search ---------- */

const STATUS_WORDS = [
  [/\b(?:in[- ]progress|doing|being worked on)\b/i, 'in-progress', 'in progress'],
  [/\b(?:done|finished|completed|closed)\b/i, 'done', 'done'],
  [/\b(?:in review|review|reviewing)\b/i, 'review', 'review'],
  [/\b(?:to ?do|open|not started)\b/i, 'todo', 'to do'],
];

// Understands things like "my overdue bugs this week", "unassigned urgent", "blocked in progress", "meera's stories #auth".
export const parseSmartSearch = (input, { members = [], now = new Date() } = {}) => {
  let s = ` ${String(input || '')} `;
  const q = { text: '', me: false, assignee: null, type: null, status: null, priority: null, overdue: false, blocked: false, label: null, dueWithin: null, chips: [] };
  const chip = (label) => q.chips.push(label);
  const take = (re, fn) => {
    const m = s.match(re);
    if (!m) return false;
    s = s.replace(m[0], ' ');
    fn(m);
    return true;
  };

  take(/\b(?:my|mine|assigned to me)\b/i, () => { q.me = true; chip('assigned to me'); });
  take(/\bunassigned\b/i, () => { q.assignee = 'unassigned'; chip('unassigned'); });
  take(/(?:@|\bassigned to\s+|\bfor\s+)([a-z][\w-]*)|\b([a-z][\w-]*)['’]s\b/i, (m) => {
    const user = findMember(m[1] || m[2], members);
    if (user) { q.assignee = user._id; chip(`assigned to ${user.name}`); } else s += ` ${m[0]}`;
  });
  take(/\boverdue\b/i, () => { q.overdue = true; chip('overdue'); });
  take(/\bblocked\b/i, () => { q.blocked = true; chip('blocked'); });
  take(/(?:#|\blabel(?:led)?\s+)([a-z0-9][a-z0-9-]*)/i, (m) => { q.label = normalizeLabel(m[1]); chip(`label ${q.label}`); });
  take(/\b(urgent|high|medium|low)(?:\s+priority)?\b/i, (m) => {
    if (m[1].toLowerCase() === 'urgent' || /priority/i.test(m[0])) { q.priority = m[1].toLowerCase(); chip(`${q.priority} priority`); } else s += ` ${m[0]}`;
  });
  take(/\b(bugs?|stories|story|tasks?|sub-?tasks?)\b/i, (m) => {
    q.type = TYPES[m[1].toLowerCase().replace('sub-task', 'subtask').replace(/s$/, (x) => (m[1].toLowerCase() === 'stories' ? x : ''))] || TYPES[m[1].toLowerCase()] || null;
    if (q.type) chip(`${q.type}s`);
  });
  for (const [re, status, label] of STATUS_WORDS) {
    if (!q.status && take(re, () => { q.status = status; chip(label); })) break;
  }
  take(/\b(?:due\s+)?(?:this week|next 7 days)\b/i, () => { q.dueWithin = 7; chip('due within a week'); });
  take(/\b(?:due\s+)?today\b/i, () => { q.dueWithin = 0; chip('due today'); });
  void now;
  q.text = s.replace(/\s+/g, ' ').trim();
  return q;
};

export const matchesSmartSearch = (task, q, { meId, byId, now = new Date() }) => {
  if (q.me && task.assignee?._id !== meId) return false;
  if (q.assignee === 'unassigned' && task.assignee) return false;
  if (q.assignee && q.assignee !== 'unassigned' && task.assignee?._id !== q.assignee) return false;
  if (q.type && task.type !== q.type) return false;
  if (q.status && task.status !== q.status) return false;
  if (q.priority && task.priority !== q.priority) return false;
  if (q.label && !(task.tags || []).includes(q.label)) return false;
  if (q.overdue && !(task.status !== 'done' && task.dueDate && new Date(task.dueDate).getTime() < new Date(isoDay(now)).getTime())) return false;
  if (q.blocked && !(task.status !== 'done' && (task.blockedBy || []).some((id) => byId.get(id) && byId.get(id).status !== 'done'))) return false;
  if (q.dueWithin !== null) {
    const due = task.dueDate && new Date(task.dueDate).getTime();
    const start = new Date(isoDay(now)).getTime();
    if (!due || task.status === 'done' || due < start || due >= start + (q.dueWithin + 1) * DAY) return false;
  }
  if (q.text && !`${task.key} ${task.title}`.toLowerCase().includes(q.text.toLowerCase())) return false;
  return true;
};

// Open issues that still wait on something unfinished.
export const isBlocked = (task, byId) =>
  task.status !== 'done' && (task.blockedBy || []).some((id) => byId.get(id) && byId.get(id).status !== 'done');
