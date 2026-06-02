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

describe('isValidUsername edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidUsername('abc')).toBe(true);
    expect(v.isValidUsername('User123')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidUsername('has space')).toBe(false);
    expect(v.isValidUsername('this_username_is_way_too_long')).toBe(false);
  });
});

describe('isValidUsername with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidUsername(undefined)).toBe(false);
    expect(v.isValidUsername(null)).toBe(false);
    expect(v.isValidUsername(42)).toBe(false);
  });
});

describe('isValidEmail edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidEmail('x.y@mail.org')).toBe(true);
    expect(v.isValidEmail('u+tag@site.io')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidEmail('a@b')).toBe(false);
    expect(v.isValidEmail('@x.com')).toBe(false);
  });
});

describe('isValidEmail with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidEmail(undefined)).toBe(false);
    expect(v.isValidEmail(null)).toBe(false);
    expect(v.isValidEmail(42)).toBe(false);
  });
});

describe('isStrongPassword', () => {
  it('accepts a valid value', () => {
    expect(v.isStrongPassword('Passw0rdX')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isStrongPassword('short1A')).toBe(false);
  });
});

describe('isStrongPassword edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isStrongPassword('Abcdefg1')).toBe(true);
    expect(v.isStrongPassword('LongPass123')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isStrongPassword('alllowercase1')).toBe(false);
    expect(v.isStrongPassword('NoDigitsHere')).toBe(false);
  });
});

describe('isStrongPassword with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isStrongPassword(undefined)).toBe(false);
    expect(v.isStrongPassword(null)).toBe(false);
    expect(v.isStrongPassword(42)).toBe(false);
  });
});

describe('isValidPriority', () => {
  it('accepts a valid value', () => {
    expect(v.isValidPriority('low')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidPriority('critical')).toBe(false);
  });
});
