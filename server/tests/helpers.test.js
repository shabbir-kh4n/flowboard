import { describe, it, expect } from '@jest/globals';
import * as h from '../utils/helpers.js';

describe('pick', () => {
  it('works as expected', () => {
    expect(h.pick({ a: 1, b: 2 }, ['a'])).toEqual({ a: 1 });
  });
});
