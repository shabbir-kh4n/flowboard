import { describe, it, expect } from 'vitest';
import { parseQuickCreate, parseSmartSearch, matchesSmartSearch, parseWhen, findMember, isBlocked } from './nl.js';

const members = [
  { user: { _id: 'm1', name: 'Meera Iyer' } },
  { user: { _id: 'm2', name: 'Aarav Mehta' } },
  { user: { _id: 'm3', name: 'Aarav Shah' } },
];
// 2026-06-30 is a Tuesday.
const now = new Date('2026-06-30T10:00:00Z');

describe('parseWhen', () => {
  it('understands relative days and weekdays', () => {
    expect(parseWhen('today', now)).toBe('2026-06-30');
    expect(parseWhen('tomorrow', now)).toBe('2026-07-01');
    expect(parseWhen('in 3 days', now)).toBe('2026-07-03');
    expect(parseWhen('friday', now)).toBe('2026-07-03');
    expect(parseWhen('tuesday', now)).toBe('2026-07-07');
    expect(parseWhen('whenever', now)).toBeNull();
  });
});

describe('findMember', () => {
  it('matches first or full names, and refuses ambiguous ones', () => {
    expect(findMember('meera', members).name).toBe('Meera Iyer');
    expect(findMember('Aarav Shah', members)._id).toBe('m3');
    expect(findMember('aarav', members)).toBeNull();
  });
});

describe('parseQuickCreate', () => {
  it('splits a sentence into issue fields', () => {
    const r = parseQuickCreate('bug login fails on Safari, high, assign Meera, label auth', { members, now });
    expect(r).toMatchObject({ title: 'login fails on Safari', type: 'bug', priority: 'high', assignee: 'm1', tags: ['auth'] });
  });

  it('reads points, due dates and #labels written inline', () => {
    const r = parseQuickCreate('story: export report as CSV 5 pts due friday #reports @meera', { members, now });
    expect(r).toMatchObject({ title: 'export report as CSV', type: 'story', storyPoints: 5, dueDate: '2026-07-03', tags: ['reports'], assignee: 'm1' });
  });

  it('keeps words that only look like options when they are part of the title', () => {
    const r = parseQuickCreate('Handle high CPU usage on the worker', { members, now });
    expect(r.title).toBe('Handle high CPU usage on the worker');
    expect(r.priority).toBeNull();
    expect(r.type).toBeNull();
  });

  it('leaves an unknown or ambiguous assignee in the title', () => {
    expect(parseQuickCreate('fix header, assign Aarav', { members, now }).assignee).toBeNull();
  });

  it('accepts priority and date as comma-separated words', () => {
    const r = parseQuickCreate('Write release notes, urgent, tomorrow', { members, now });
    expect(r).toMatchObject({ title: 'Write release notes', priority: 'urgent', dueDate: '2026-07-01' });
  });
});

describe('smart search', () => {
  const tasks = {
    a: { _id: 'a', key: 'X-1', title: 'Login bug', type: 'bug', status: 'todo', assignee: { _id: 'me' }, dueDate: '2026-06-20', tags: ['auth'], priority: 'high' },
    b: { _id: 'b', key: 'X-2', title: 'Search story', type: 'story', status: 'in-progress', assignee: { _id: 'm1' }, dueDate: '2026-07-02', tags: [], priority: 'low', blockedBy: ['a'] },
    c: { _id: 'c', key: 'X-3', title: 'Old bug', type: 'bug', status: 'done', assignee: { _id: 'me' }, dueDate: '2026-06-01', tags: [], priority: 'low' },
  };
  const byId = new Map(Object.entries(tasks));
  const run = (text) => {
    const q = parseSmartSearch(text, { members, now });
    return Object.values(tasks).filter((t) => matchesSmartSearch(t, q, { meId: 'me', byId, now })).map((t) => t._id);
  };

  it('"my overdue bugs" finds only open overdue bugs assigned to me', () => {
    expect(run('my overdue bugs')).toEqual(['a']);
  });

  it('understands people, status, labels and blockers', () => {
    expect(run("meera's stories")).toEqual(['b']);
    expect(run('in progress')).toEqual(['b']);
    expect(run('#auth')).toEqual(['a']);
    expect(run('blocked')).toEqual(['b']);
    expect(run('done bugs')).toEqual(['c']);
    expect(run('high priority')).toEqual(['a']);
    expect(run('due this week')).toEqual(['b']);
  });

  it('keeps leftover words as a text match and lists what it understood', () => {
    expect(run('search')).toEqual(['b']);
    const q = parseSmartSearch('my overdue bugs', { members, now });
    expect(q.chips).toEqual(['assigned to me', 'overdue', 'bugs']);
  });

  it('isBlocked ignores finished blockers', () => {
    expect(isBlocked(tasks.b, byId)).toBe(true);
    expect(isBlocked({ ...tasks.b, blockedBy: ['c'] }, byId)).toBe(false);
  });
});
