import { describe, it, expect } from '@jest/globals';
import * as v from '../utils/validators.js';

describe('isNonEmptyString', () => {
  it('accepts non-empty strings', () => {
    expect(v.isNonEmptyString('hello')).toBe(true);
  });

  it('rejects empty and non-string values', () => {
    expect(v.isNonEmptyString('   ')).toBe(false);
    expect(v.isNonEmptyString(undefined)).toBe(false);
  });
});
