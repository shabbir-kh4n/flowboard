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

describe('isValidEmail', () => {
  it('accepts a valid value', () => {
    expect(v.isValidEmail('a@b.com')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidEmail('abc')).toBe(false);
  });
});

describe('isValidUsername', () => {
  it('accepts a valid value', () => {
    expect(v.isValidUsername('john_doe')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidUsername('ab')).toBe(false);
  });
});
