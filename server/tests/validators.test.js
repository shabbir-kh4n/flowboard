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

describe('isValidObjectId', () => {
  it('accepts a valid value', () => {
    expect(v.isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidObjectId('123')).toBe(false);
  });
});

describe('isValidObjectId edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidObjectId('5F9D88B9C1E4A83B7C2D1E0F')).toBe(true);
    expect(v.isValidObjectId('000000000000000000000000')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidObjectId('xyz')).toBe(false);
    expect(v.isValidObjectId('507f1f77bcf86cd79943901g')).toBe(false);
  });
});

describe('isValidObjectId with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidObjectId(undefined)).toBe(false);
    expect(v.isValidObjectId(null)).toBe(false);
    expect(v.isValidObjectId(42)).toBe(false);
  });
});

describe('isValidStatus', () => {
  it('accepts a valid value', () => {
    expect(v.isValidStatus('todo')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidStatus('finished')).toBe(false);
  });
});

describe('isValidPriority edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidPriority('high')).toBe(true);
    expect(v.isValidPriority('urgent')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidPriority('')).toBe(false);
    expect(v.isValidPriority('LOW')).toBe(false);
  });
});

describe('isValidPriority with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidPriority(undefined)).toBe(false);
    expect(v.isValidPriority(null)).toBe(false);
    expect(v.isValidPriority(42)).toBe(false);
  });
});

describe('isValidStatus edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidStatus('in-progress')).toBe(true);
    expect(v.isValidStatus('done')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidStatus('Done')).toBe(false);
    expect(v.isValidStatus('in progress')).toBe(false);
  });
});

describe('isValidStatus with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidStatus(undefined)).toBe(false);
    expect(v.isValidStatus(null)).toBe(false);
    expect(v.isValidStatus(42)).toBe(false);
  });
});

describe('isValidHexColor with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidHexColor(undefined)).toBe(false);
    expect(v.isValidHexColor(null)).toBe(false);
    expect(v.isValidHexColor(42)).toBe(false);
  });
});

describe('isValidHexColor', () => {
  it('accepts a valid value', () => {
    expect(v.isValidHexColor('#fff')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidHexColor('fff')).toBe(false);
  });
});

describe('isValidHexColor edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidHexColor('#1A2b3C')).toBe(true);
    expect(v.isValidHexColor('#000000')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidHexColor('#ff')).toBe(false);
    expect(v.isValidHexColor('#GGGGGG')).toBe(false);
  });
});

describe('isValidDateString', () => {
  it('accepts a valid value', () => {
    expect(v.isValidDateString('2024-01-15')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidDateString('2024/01/15')).toBe(false);
  });
});

describe('isValidDateString edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidDateString('1999-12-31')).toBe(true);
    expect(v.isValidDateString('2030-06-01')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidDateString('15-01-2024')).toBe(false);
    expect(v.isValidDateString('2024-13-45')).toBe(false);
  });
});

describe('isValidDateString with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidDateString(undefined)).toBe(false);
    expect(v.isValidDateString(null)).toBe(false);
    expect(v.isValidDateString(42)).toBe(false);
  });
});

describe('isValidProjectName', () => {
  it('accepts a valid value', () => {
    expect(v.isValidProjectName('My Project')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidProjectName('ab')).toBe(false);
  });
});

describe('isValidTag', () => {
  it('accepts a valid value', () => {
    expect(v.isValidTag('bug')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidTag('A')).toBe(false);
  });
});

describe('isValidTag edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidTag('front-end')).toBe(true);
    expect(v.isValidTag('v2')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidTag('has space')).toBe(false);
    expect(v.isValidTag('a')).toBe(false);
  });
});

describe('isValidTag with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidTag(undefined)).toBe(false);
    expect(v.isValidTag(null)).toBe(false);
    expect(v.isValidTag(42)).toBe(false);
  });
});

describe('isValidProjectName edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidProjectName('abc')).toBe(true);
    expect(v.isValidProjectName('  Padded Name  ')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidProjectName('   x ')).toBe(false);
    expect(v.isValidProjectName('')).toBe(false);
  });
});

describe('isValidProjectName with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidProjectName(undefined)).toBe(false);
    expect(v.isValidProjectName(null)).toBe(false);
    expect(v.isValidProjectName(42)).toBe(false);
  });
});

describe('isValidTaskTitle', () => {
  it('accepts a valid value', () => {
    expect(v.isValidTaskTitle('Fix bug')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidTaskTitle('')).toBe(false);
  });
});

describe('isValidTaskTitle edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidTaskTitle('a')).toBe(true);
    expect(v.isValidTaskTitle('x'.repeat(120))).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidTaskTitle('   ')).toBe(false);
    expect(v.isValidTaskTitle('x'.repeat(121))).toBe(false);
  });
});

describe('isValidTaskTitle with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidTaskTitle(undefined)).toBe(false);
    expect(v.isValidTaskTitle(null)).toBe(false);
    expect(v.isValidTaskTitle(42)).toBe(false);
  });
});

describe('isValidPageSize', () => {
  it('accepts a valid value', () => {
    expect(v.isValidPageSize('1')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidPageSize('0')).toBe(false);
  });
});

describe('isValidPageNumber', () => {
  it('accepts a valid value', () => {
    expect(v.isValidPageNumber('1')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidPageNumber('0')).toBe(false);
  });
});

describe('isValidPageNumber edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidPageNumber('25')).toBe(true);
    expect(v.isValidPageNumber('999999')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidPageNumber('-1')).toBe(false);
    expect(v.isValidPageNumber('abc')).toBe(false);
  });
});

describe('isValidPageNumber with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidPageNumber(undefined)).toBe(false);
    expect(v.isValidPageNumber(null)).toBe(false);
    expect(v.isValidPageNumber(42)).toBe(false);
  });
});

describe('isValidPageSize edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidPageSize('20')).toBe(true);
    expect(v.isValidPageSize('100')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidPageSize('101')).toBe(false);
    expect(v.isValidPageSize('ten')).toBe(false);
  });
});

describe('isValidPageSize with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidPageSize(undefined)).toBe(false);
    expect(v.isValidPageSize(null)).toBe(false);
    expect(v.isValidPageSize(42)).toBe(false);
  });
});

describe('isValidUrl', () => {
  it('accepts a valid value', () => {
    expect(v.isValidUrl('https://example.com')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidUrl('ftp://x.com')).toBe(false);
  });
});

describe('isValidUrl edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidUrl('http://localhost:3000')).toBe(true);
    expect(v.isValidUrl('https://a.io/path?q=1')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidUrl('example.com')).toBe(false);
    expect(v.isValidUrl('http://')).toBe(false);
  });
});

describe('isValidUrl with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidUrl(undefined)).toBe(false);
    expect(v.isValidUrl(null)).toBe(false);
    expect(v.isValidUrl(42)).toBe(false);
  });
});

describe('isValidSlug', () => {
  it('accepts a valid value', () => {
    expect(v.isValidSlug('my-project')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidSlug('My-Project')).toBe(false);
  });
});

describe('isValidSlug edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidSlug('a')).toBe(true);
    expect(v.isValidSlug('v2-release')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidSlug('-start')).toBe(false);
    expect(v.isValidSlug('double--dash')).toBe(false);
  });
});

describe('isValidSlug with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidSlug(undefined)).toBe(false);
    expect(v.isValidSlug(null)).toBe(false);
    expect(v.isValidSlug(42)).toBe(false);
  });
});

describe('isValidRole', () => {
  it('accepts a valid value', () => {
    expect(v.isValidRole('admin')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidRole('owner')).toBe(false);
  });
});

describe('isValidRole edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidRole('member')).toBe(true);
    expect(v.isValidRole('viewer')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidRole('Admin')).toBe(false);
    expect(v.isValidRole('')).toBe(false);
  });
});

describe('isValidRole with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidRole(undefined)).toBe(false);
    expect(v.isValidRole(null)).toBe(false);
    expect(v.isValidRole(42)).toBe(false);
  });
});

describe('isValidSortField with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidSortField(undefined)).toBe(false);
    expect(v.isValidSortField(null)).toBe(false);
    expect(v.isValidSortField(42)).toBe(false);
  });
});

describe('isValidSortOrder', () => {
  it('accepts a valid value', () => {
    expect(v.isValidSortOrder('asc')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidSortOrder('up')).toBe(false);
  });
});

describe('isValidSortField', () => {
  it('accepts a valid value', () => {
    expect(v.isValidSortField('createdAt')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidSortField('created')).toBe(false);
  });
});

describe('isValidSortOrder edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidSortOrder('desc')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidSortOrder('ASC')).toBe(false);
    expect(v.isValidSortOrder('')).toBe(false);
  });
});

describe('isValidSortOrder with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidSortOrder(undefined)).toBe(false);
    expect(v.isValidSortOrder(null)).toBe(false);
    expect(v.isValidSortOrder(42)).toBe(false);
  });
});

describe('isValidTimeZone', () => {
  it('accepts a valid value', () => {
    expect(v.isValidTimeZone('Asia/Kolkata')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidTimeZone('UTC')).toBe(false);
  });
});

describe('isValidSortField edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidSortField('dueDate')).toBe(true);
    expect(v.isValidSortField('title')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidSortField('id')).toBe(false);
    expect(v.isValidSortField('DUEDATE')).toBe(false);
  });
});

describe('isValidTimeZone edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidTimeZone('Europe/London')).toBe(true);
    expect(v.isValidTimeZone('America/New_York')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidTimeZone('Asia')).toBe(false);
    expect(v.isValidTimeZone('Asia/Kolkata/Extra')).toBe(false);
  });
});

describe('isValidTimeZone with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidTimeZone(undefined)).toBe(false);
    expect(v.isValidTimeZone(null)).toBe(false);
    expect(v.isValidTimeZone(42)).toBe(false);
  });
});

describe('isValidPhone', () => {
  it('accepts a valid value', () => {
    expect(v.isValidPhone('+919876543210')).toBe(true);
  });

  it('rejects an invalid value', () => {
    expect(v.isValidPhone('12345')).toBe(false);
  });
});

describe('isValidPhone edge cases', () => {
  it('accepts more valid values', () => {
    expect(v.isValidPhone('1234567')).toBe(true);
    expect(v.isValidPhone('+14155552671')).toBe(true);
  });

  it('rejects more invalid values', () => {
    expect(v.isValidPhone('+12-34')).toBe(false);
    expect(v.isValidPhone('abcdefghij')).toBe(false);
  });
});

describe('isValidPhone with non-string input', () => {
  it('returns false for non-strings', () => {
    expect(v.isValidPhone(undefined)).toBe(false);
    expect(v.isValidPhone(null)).toBe(false);
    expect(v.isValidPhone(42)).toBe(false);
  });
});
