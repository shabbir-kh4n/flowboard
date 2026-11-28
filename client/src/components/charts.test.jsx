import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import BurndownChart, { niceScale, shortDate } from './BurndownChart.jsx';
import VelocityChart from './VelocityChart.jsx';
import PasswordInput from './PasswordInput.jsx';

const strip = (html) => html.replace(/<!-- -->/g, '');

describe('niceScale', () => {
  it('rounds the maximum up to a tidy tick step', () => {
    expect(niceScale(14)).toEqual({ max: 15, ticks: [0, 5, 10, 15] });
    expect(niceScale(10).ticks).toEqual([0, 2, 4, 6, 8, 10]);
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceScale(3).ticks.at(-1)).toBeGreaterThanOrEqual(3);
  });
});

describe('shortDate', () => {
  it('formats an ISO day without timezone drift', () => {
    expect(shortDate('2030-01-07')).toBe('Jan 7');
  });
});

describe('BurndownChart', () => {
  const days = [
    { date: '2030-01-07', ideal: 10, scope: 10, remaining: 10 },
    { date: '2030-01-08', ideal: 5, scope: 14, remaining: 9 },
    { date: '2030-01-09', ideal: 0, scope: null, remaining: null },
  ];

  it('draws remaining, ideal and a scope line when scope changed', () => {
    const html = renderToString(<BurndownChart data={{ days, committed: 10 }} unitLabel="pts" />);
    expect(html).toContain('line-remaining');
    expect(html).toContain('line-ideal');
    expect(html).toContain('line-scope');
    expect(strip(html)).toContain('Jan 8 · 9 pts remaining');
  });

  it('omits the scope line when scope never changed and survives a one-day sprint', () => {
    const flat = days.map((d) => ({ ...d, scope: d.scope === null ? null : 10 }));
    expect(renderToString(<BurndownChart data={{ days: flat, committed: 10 }} unitLabel="pts" />)).not.toContain('line-scope');
    const one = renderToString(<BurndownChart data={{ days: [days[0]], committed: 10 }} unitLabel="issues" />);
    expect(one).toContain('<svg');
  });
});

describe('VelocityChart', () => {
  const sprints = [
    { name: 'Sprint 1', committedPoints: 10, completedPoints: 8, committedIssues: 4, completedIssues: 3 },
    { name: 'A very long sprint name', committedPoints: 12, completedPoints: 12, committedIssues: 5, completedIssues: 5 },
  ];

  it('renders a pair of bars per sprint with the average line', () => {
    const html = strip(renderToString(<VelocityChart sprints={sprints} unit="points" average={10} />));
    expect(html.match(/bar-committed/g)).toHaveLength(2);
    expect(html.match(/bar-completed/g)).toHaveLength(2);
    expect(html).toContain('avg 10');
    expect(html).toContain('A very long...');
  });

  it('switches to issue counts', () => {
    const html = strip(renderToString(<VelocityChart sprints={sprints} unit="issues" average={4} />));
    expect(html).toContain('Committed: 4 issues');
  });
});

describe('PasswordInput', () => {
  it('starts hidden with a Show button', () => {
    const html = renderToString(<PasswordInput name="password" />);
    expect(html).toContain('type="password"');
    expect(html).toContain('aria-label="Show password"');
  });
});
