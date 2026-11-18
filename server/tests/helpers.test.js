import { describe, it, expect } from '@jest/globals';
import * as h from '../utils/helpers.js';

describe('pick', () => {
  it('works as expected', () => {
    expect(h.pick({ a: 1, b: 2 }, ['a'])).toEqual({ a: 1 });
  });
});

describe('pick edge cases', () => {
  it('works as expected', () => {
    expect(h.pick({ a: 1 }, ['b'])).toEqual({});
    expect(h.pick({ a: 1, b: 2, c: 3 }, ['a', 'c'])).toEqual({ a: 1, c: 3 });
  });
});

describe('pick (table)', () => {
  it.each([
    [[{ a: 1, b: 2 }, ['a']], { a: 1 }],
    [[{ a: 1 }, ['b']], {}],
    [[{ a: 1, b: 2, c: 3 }, ['a', 'c']], { a: 1, c: 3 }],
  ])('%j -> %j', (args, expected) => {
    expect(h.pick(...args)).toEqual(expected);
  });
});

describe('omit', () => {
  it('works as expected', () => {
    expect(h.omit({ a: 1, b: 2 }, ['a'])).toEqual({ b: 2 });
  });
});

describe('omit edge cases', () => {
  it('works as expected', () => {
    expect(h.omit({ a: 1 }, [])).toEqual({ a: 1 });
    expect(h.omit({ a: 1 }, ['a'])).toEqual({});
  });
});

describe('omit (table)', () => {
  it.each([
    [[{ a: 1, b: 2 }, ['a']], { b: 2 }],
    [[{ a: 1 }, []], { a: 1 }],
    [[{ a: 1 }, ['a']], {}],
  ])('%j -> %j', (args, expected) => {
    expect(h.omit(...args)).toEqual(expected);
  });
});

describe('parseBoolean', () => {
  it('works as expected', () => {
    expect(h.parseBoolean('true')).toEqual(true);
  });
});

describe('parsePagination', () => {
  it('works as expected', () => {
    expect(h.parsePagination({ page: '2', limit: '5' })).toEqual({ page: 2, limit: 5, skip: 5 });
  });
});

describe('parseBoolean edge cases', () => {
  it('works as expected', () => {
    expect(h.parseBoolean('false')).toEqual(false);
    expect(h.parseBoolean('maybe', true)).toEqual(true);
  });
});

describe('parseBoolean (table)', () => {
  it.each([
    [['true'], true],
    [['false'], false],
    [['maybe', true], true],
  ])('%j -> %j', (args, expected) => {
    expect(h.parseBoolean(...args)).toEqual(expected);
  });
});

describe('parsePagination edge cases', () => {
  it('works as expected', () => {
    expect(h.parsePagination({})).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(h.parsePagination({ page: '-3', limit: '500' })).toEqual({ page: 1, limit: 100, skip: 0 });
  });
});

describe('parsePagination (table)', () => {
  it.each([
    [[{ page: '2', limit: '5' }], { page: 2, limit: 5, skip: 5 }],
    [[{}], { page: 1, limit: 10, skip: 0 }],
    [[{ page: '-3', limit: '500' }], { page: 1, limit: 100, skip: 0 }],
  ])('%j -> %j', (args, expected) => {
    expect(h.parsePagination(...args)).toEqual(expected);
  });
});

describe('buildSort edge cases', () => {
  it('works as expected', () => {
    expect(h.buildSort()).toEqual({ createdAt: -1 });
    expect(h.buildSort('dueDate')).toEqual({ dueDate: -1 });
  });
});

describe('escapeRegex', () => {
  it('works as expected', () => {
    expect(h.escapeRegex('a.b')).toEqual('a\\.b');
  });
});

describe('buildSort', () => {
  it('works as expected', () => {
    expect(h.buildSort('title', 'asc')).toEqual({ title: 1 });
  });
});

describe('buildSort (table)', () => {
  it.each([
    [['title', 'asc'], { title: 1 }],
    [[], { createdAt: -1 }],
    [['dueDate'], { dueDate: -1 }],
  ])('%j -> %j', (args, expected) => {
    expect(h.buildSort(...args)).toEqual(expected);
  });
});

describe('getPagingMeta', () => {
  it('works as expected', () => {
    expect(h.getPagingMeta(45, 1, 10)).toEqual({ total: 45, page: 1, pages: 5, hasNext: true });
  });
});

describe('getPagingMeta edge cases', () => {
  it('works as expected', () => {
    expect(h.getPagingMeta(45, 5, 10)).toEqual({ total: 45, page: 5, pages: 5, hasNext: false });
    expect(h.getPagingMeta(0, 1, 10)).toEqual({ total: 0, page: 1, pages: 0, hasNext: false });
  });
});

describe('getPagingMeta (table)', () => {
  it.each([
    [[45, 1, 10], { total: 45, page: 1, pages: 5, hasNext: true }],
    [[45, 5, 10], { total: 45, page: 5, pages: 5, hasNext: false }],
    [[0, 1, 10], { total: 0, page: 1, pages: 0, hasNext: false }],
  ])('%j -> %j', (args, expected) => {
    expect(h.getPagingMeta(...args)).toEqual(expected);
  });
});

describe('sanitizeText', () => {
  it('works as expected', () => {
    expect(h.sanitizeText('<b>hi</b> there ')).toEqual('hi there');
  });
});

describe('escapeRegex edge cases', () => {
  it('works as expected', () => {
    expect(h.escapeRegex('1+1=2')).toEqual('1\\+1=2');
    expect(h.escapeRegex('plain')).toEqual('plain');
  });
});

describe('escapeRegex (table)', () => {
  it.each([
    [['a.b'], 'a\\.b'],
    [['1+1=2'], '1\\+1=2'],
    [['plain'], 'plain'],
  ])('%j -> %j', (args, expected) => {
    expect(h.escapeRegex(...args)).toEqual(expected);
  });
});

describe('toArray', () => {
  it('works as expected', () => {
    expect(h.toArray(undefined)).toEqual([]);
  });
});

describe('toArray edge cases', () => {
  it('works as expected', () => {
    expect(h.toArray('a')).toEqual(['a']);
    expect(h.toArray(['a', 'b'])).toEqual(['a', 'b']);
  });
});

describe('toArray (table)', () => {
  it.each([
    [[undefined], []],
    [['a'], ['a']],
    [[['a', 'b']], ['a', 'b']],
  ])('%j -> %j', (args, expected) => {
    expect(h.toArray(...args)).toEqual(expected);
  });
});

describe('groupBy', () => {
  it('works as expected', () => {
    expect(h.groupBy([{ s: 'a' }, { s: 'b' }, { s: 'a' }], 's')).toEqual({ a: [{ s: 'a' }, { s: 'a' }], b: [{ s: 'b' }] });
  });
});

describe('sanitizeText edge cases', () => {
  it('works as expected', () => {
    expect(h.sanitizeText(null)).toEqual('');
    expect(h.sanitizeText('plain')).toEqual('plain');
  });
});

describe('sanitizeText (table)', () => {
  it.each([
    [['<b>hi</b> there '], 'hi there'],
    [[null], ''],
    [['plain'], 'plain'],
  ])('%j -> %j', (args, expected) => {
    expect(h.sanitizeText(...args)).toEqual(expected);
  });
});

describe('groupBy edge cases', () => {
  it('works as expected', () => {
    expect(h.groupBy([], 's')).toEqual({});
    expect(h.groupBy([{ s: 'x' }], 's')).toEqual({ x: [{ s: 'x' }] });
  });
});

describe('groupBy (table)', () => {
  it.each([
    [[[{ s: 'a' }, { s: 'b' }, { s: 'a' }], 's'], { a: [{ s: 'a' }, { s: 'a' }], b: [{ s: 'b' }] }],
    [[[], 's'], {}],
    [[[{ s: 'x' }], 's'], { x: [{ s: 'x' }] }],
  ])('%j -> %j', (args, expected) => {
    expect(h.groupBy(...args)).toEqual(expected);
  });
});

describe('unique', () => {
  it('works as expected', () => {
    expect(h.unique([1, 2, 2, 3])).toEqual([1, 2, 3]);
  });
});

describe('unique edge cases', () => {
  it('works as expected', () => {
    expect(h.unique([])).toEqual([]);
    expect(h.unique(['a', 'a'])).toEqual(['a']);
  });
});

describe('unique (table)', () => {
  it.each([
    [[[1, 2, 2, 3]], [1, 2, 3]],
    [[[]], []],
    [[['a', 'a']], ['a']],
  ])('%j -> %j', (args, expected) => {
    expect(h.unique(...args)).toEqual(expected);
  });
});
