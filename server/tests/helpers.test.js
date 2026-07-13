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
