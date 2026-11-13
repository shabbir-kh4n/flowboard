import { describe, it, expect } from 'vitest';
import * as f from './format.js';

describe('formatDate', () => {
  it('formats an ISO string as YYYY-MM-DD', () => {
    expect(f.formatDate('2024-03-05T10:20:30.000Z')).toBe('2024-03-05');
  });
});

describe('capitalize', () => {
  it('works as expected', () => {
    expect(f.capitalize('hello')).toEqual('Hello');
  });
});

describe('capitalize edge cases', () => {
  it('works as expected', () => {
    expect(f.capitalize('')).toEqual('');
    expect(f.capitalize('a')).toEqual('A');
  });
});

describe('capitalize (table)', () => {
  it.each([
    [['hello'], 'Hello'],
    [[''], ''],
    [['a'], 'A'],
  ])('%j -> %j', (args, expected) => {
    expect(f.capitalize(...args)).toEqual(expected);
  });
});

describe('truncate', () => {
  it('works as expected', () => {
    expect(f.truncate('hello world', 8)).toEqual('hello...');
  });
});

describe('pluralize', () => {
  it('works as expected', () => {
    expect(f.pluralize(1, 'task')).toEqual('1 task');
  });
});

describe('pluralize edge cases', () => {
  it('works as expected', () => {
    expect(f.pluralize(3, 'task')).toEqual('3 tasks');
    expect(f.pluralize(0, 'task')).toEqual('0 tasks');
  });
});

describe('pluralize (table)', () => {
  it.each([
    [[1, 'task'], '1 task'],
    [[3, 'task'], '3 tasks'],
    [[0, 'task'], '0 tasks'],
  ])('%j -> %j', (args, expected) => {
    expect(f.pluralize(...args)).toEqual(expected);
  });
});

describe('formatPriority', () => {
  it('works as expected', () => {
    expect(f.formatPriority('low')).toEqual('Low');
  });
});

describe('truncate edge cases', () => {
  it('works as expected', () => {
    expect(f.truncate('short', 10)).toEqual('short');
    expect(f.truncate('exact', 5)).toEqual('exact');
  });
});

describe('truncate (table)', () => {
  it.each([
    [['hello world', 8], 'hello...'],
    [['short', 10], 'short'],
    [['exact', 5], 'exact'],
  ])('%j -> %j', (args, expected) => {
    expect(f.truncate(...args)).toEqual(expected);
  });
});

describe('formatPriority edge cases', () => {
  it('works as expected', () => {
    expect(f.formatPriority('urgent')).toEqual('Urgent');
    expect(f.formatPriority('nope')).toEqual('Unknown');
  });
});

describe('formatStatus', () => {
  it('works as expected', () => {
    expect(f.formatStatus('todo')).toEqual('Todo');
  });
});

describe('initials', () => {
  it('works as expected', () => {
    expect(f.initials('john doe')).toEqual('JD');
  });
});

describe('formatPriority (table)', () => {
  it.each([
    [['low'], 'Low'],
    [['urgent'], 'Urgent'],
    [['nope'], 'Unknown'],
  ])('%j -> %j', (args, expected) => {
    expect(f.formatPriority(...args)).toEqual(expected);
  });
});

describe('formatStatus edge cases', () => {
  it('works as expected', () => {
    expect(f.formatStatus('in-progress')).toEqual('In Progress');
    expect(f.formatStatus('done')).toEqual('Done');
  });
});

describe('formatStatus (table)', () => {
  it.each([
    [['todo'], 'Todo'],
    [['in-progress'], 'In Progress'],
    [['done'], 'Done'],
  ])('%j -> %j', (args, expected) => {
    expect(f.formatStatus(...args)).toEqual(expected);
  });
});

describe('initials edge cases', () => {
  it('works as expected', () => {
    expect(f.initials('alice')).toEqual('A');
    expect(f.initials('  mary   ann smith ')).toEqual('MA');
  });
});

describe('initials (table)', () => {
  it.each([
    [['john doe'], 'JD'],
    [['alice'], 'A'],
    [['  mary   ann smith '], 'MA'],
  ])('%j -> %j', (args, expected) => {
    expect(f.initials(...args)).toEqual(expected);
  });
});

describe('formatDuration', () => {
  it('works as expected', () => {
    expect(f.formatDuration(45)).toEqual('45m');
  });
});

describe('slugify', () => {
  it('works as expected', () => {
    expect(f.slugify('Hello World')).toEqual('hello-world');
  });
});

describe('slugify edge cases', () => {
  it('works as expected', () => {
    expect(f.slugify(' Foo  Bar! ')).toEqual('foo-bar');
    expect(f.slugify('Already-Slug')).toEqual('already-slug');
  });
});

describe('slugify (table)', () => {
  it.each([
    [['Hello World'], 'hello-world'],
    [[' Foo  Bar! '], 'foo-bar'],
    [['Already-Slug'], 'already-slug'],
  ])('%j -> %j', (args, expected) => {
    expect(f.slugify(...args)).toEqual(expected);
  });
});

describe('clamp', () => {
  it('works as expected', () => {
    expect(f.clamp(5, 0, 10)).toEqual(5);
  });
});

describe('clamp edge cases', () => {
  it('works as expected', () => {
    expect(f.clamp(-1, 0, 10)).toEqual(0);
    expect(f.clamp(99, 0, 10)).toEqual(10);
  });
});

describe('clamp (table)', () => {
  it.each([
    [[5, 0, 10], 5],
    [[-1, 0, 10], 0],
    [[99, 0, 10], 10],
  ])('%j -> %j', (args, expected) => {
    expect(f.clamp(...args)).toEqual(expected);
  });
});

describe('formatDuration edge cases', () => {
  it('works as expected', () => {
    expect(f.formatDuration(60)).toEqual('1h');
    expect(f.formatDuration(125)).toEqual('2h 5m');
  });
});

describe('formatDuration (table)', () => {
  it.each([
    [[45], '45m'],
    [[60], '1h'],
    [[125], '2h 5m'],
  ])('%j -> %j', (args, expected) => {
    expect(f.formatDuration(...args)).toEqual(expected);
  });
});

describe('percent', () => {
  it('works as expected', () => {
    expect(f.percent(1, 4)).toEqual(25);
  });
});

describe('percent edge cases', () => {
  it('works as expected', () => {
    expect(f.percent(0, 0)).toEqual(0);
    expect(f.percent(2, 3)).toEqual(67);
  });
});

describe('isOverdue edge cases', () => {
  it('works as expected', () => {
    expect(f.isOverdue('2999-01-01')).toEqual(false);
    expect(f.isOverdue('2024-01-10', new Date('2024-01-11'))).toEqual(true);
  });
});

describe('daysUntil', () => {
  it('works as expected', () => {
    expect(f.daysUntil('2024-01-11', new Date('2024-01-10'))).toEqual(1);
  });
});

describe('percent (table)', () => {
  it.each([
    [[1, 4], 25],
    [[0, 0], 0],
    [[2, 3], 67],
  ])('%j -> %j', (args, expected) => {
    expect(f.percent(...args)).toEqual(expected);
  });
});

describe('isOverdue (table)', () => {
  it.each([
    [['2000-01-01'], true],
    [['2999-01-01'], false],
    [['2024-01-10', new Date('2024-01-11')], true],
  ])('%j -> %j', (args, expected) => {
    expect(f.isOverdue(...args)).toEqual(expected);
  });
});

describe('isOverdue', () => {
  it('works as expected', () => {
    expect(f.isOverdue('2000-01-01')).toEqual(true);
  });
});

describe('daysUntil edge cases', () => {
  it('works as expected', () => {
    expect(f.daysUntil('2024-01-10', new Date('2024-01-10'))).toEqual(0);
    expect(f.daysUntil('2024-01-08', new Date('2024-01-10'))).toEqual(-2);
  });
});

describe('daysUntil (table)', () => {
  it.each([
    [['2024-01-11', new Date('2024-01-10')], 1],
    [['2024-01-10', new Date('2024-01-10')], 0],
    [['2024-01-08', new Date('2024-01-10')], -2],
  ])('%j -> %j', (args, expected) => {
    expect(f.daysUntil(...args)).toEqual(expected);
  });
});
