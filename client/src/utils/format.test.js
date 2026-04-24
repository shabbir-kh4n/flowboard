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
