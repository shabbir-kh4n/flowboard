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
