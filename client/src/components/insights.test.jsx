import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { HealthRing, LeadTimeScatter, FlowDiagram } from './InsightsView.jsx';
import { layoutGraph } from './DependencyGraph.jsx';
import { Dependencies, Decisions, Activity, describeActivity } from './IssueInsights.jsx';
import MyDay, { orderForFocus } from './MyDay.jsx';
import QuickCreate from './QuickCreate.jsx';
import Board from './Board.jsx';

const strip = (html) => html.replace(/<!-- -->/g, '');
const inRouter = (node) => strip(renderToString(<StaticRouter location="/">{node}</StaticRouter>));
const me = { _id: 'me', name: 'Olivia Ray' };
const project = { _id: 'p1', name: 'Demo' };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString();

const tasks = [
  { _id: 'a', type: 'story', key: 'N-1', title: 'Auth service', status: 'in-progress', priority: 'high', assignee: me, sprint: 's' },
  { _id: 'b', type: 'story', key: 'N-2', title: 'Login page', status: 'todo', priority: 'medium', assignee: me, sprint: 's', blockedBy: ['a'] },
  { _id: 'c', type: 'bug', key: 'N-3', title: 'Crash on save', status: 'todo', priority: 'urgent', assignee: me, sprint: 's', dueDate: day(-3) },
  { _id: 'd', type: 'task', key: 'N-4', title: 'Docs', status: 'todo', priority: 'low', assignee: me, sprint: 's' },
  { _id: 'e', type: 'task', key: 'N-5', title: 'Not mine', status: 'todo', priority: 'low', assignee: { _id: 'x', name: 'X' }, sprint: 's' },
];
const byId = new Map(tasks.map((t) => [t._id, t]));

describe('charts', () => {
  it('draws the health ring with an accessible score', () => {
    const html = renderToString(<HealthRing score={61} level="at-risk" />);
    expect(html).toContain('Health score 61 out of 100');
    expect(html).toContain('health-at-risk');
  });

  it('draws lead time dots with percentile lines, or an empty message', () => {
    const points = [
      { _id: '1', key: 'N-1', title: 'A', date: '2026-06-01', days: 3 },
      { _id: '2', key: 'N-2', title: 'B', date: '2026-06-20', days: 20 },
    ];
    const html = strip(renderToString(<LeadTimeScatter points={points} p50={3} p85={10} />));
    expect(html.match(/<circle/g)).toHaveLength(2);
    expect(html).toContain('dot-slow');
    expect(renderToString(<LeadTimeScatter points={[]} p50={0} p85={0} />)).toContain('No issues finished');
  });

  it('draws the cumulative flow bands', () => {
    const cfd = Array.from({ length: 5 }, (_, i) => ({ date: `2026-06-0${i + 1}`, done: i, open: 5 - i }));
    const html = renderToString(<FlowDiagram cfd={cfd} />);
    expect(html).toContain('cfd-done');
    expect(html).toContain('cfd-open');
  });
});

describe('layoutGraph', () => {
  it('puts blockers left of what they block and stacks siblings', () => {
    const nodes = [
      { _id: 'a', key: 'N-1', layer: 0 },
      { _id: 'b', key: 'N-2', layer: 1 },
      { _id: 'c', key: 'N-3', layer: 1 },
    ];
    const { positions, width, height } = layoutGraph(nodes);
    expect(positions.get('b').x).toBeGreaterThan(positions.get('a').x);
    expect(positions.get('c').y).toBeGreaterThan(positions.get('b').y);
    expect(width).toBeGreaterThan(300);
    expect(height).toBeGreaterThan(60);
  });
});

describe('issue page extras', () => {
  it('shows what blocks an issue, what it blocks, and offers to add a blocker', () => {
    const html = inRouter(<Dependencies project={project} task={byId.get('b')} tasks={tasks} canEdit onUpdate={async () => {}} onError={() => {}} />);
    expect(html).toContain('Blocked by 1');
    expect(html).toContain('Auth service');
    expect(html).toContain('Add a blocking issue');
    const blocker = inRouter(<Dependencies project={project} task={byId.get('a')} tasks={tasks} canEdit={false} onUpdate={async () => {}} onError={() => {}} />);
    expect(blocker).toContain('Blocks');
    expect(blocker).toContain('Login page');
    expect(blocker).not.toContain('Add a blocking issue');
  });

  it('lists decisions with their reasoning and hides the form from viewers', () => {
    const decisions = [{ _id: 'd1', text: 'Use Postgres', why: 'Needs joins', author: me, createdAt: '2026-06-01T00:00:00Z' }];
    const html = renderToString(<Decisions decisions={decisions} canEdit={false} onAdd={async () => {}} onDelete={async () => {}} onError={() => {}} />);
    expect(html).toContain('Use Postgres');
    expect(html).toContain('Needs joins');
    expect(html).not.toContain('Log decision');
    expect(renderToString(<Decisions decisions={[]} canEdit onAdd={async () => {}} onDelete={async () => {}} onError={() => {}} />)).toContain('Log decision');
  });

  it('describes activity entries in plain words', () => {
    expect(describeActivity({ kind: 'change', field: 'created' })).toBe('created the issue');
    expect(describeActivity({ kind: 'change', field: 'status', from: 'todo', to: 'done' })).toBe('moved from todo to done');
    expect(describeActivity({ kind: 'change', field: 'points', from: '', to: '5' })).toBe('changed points from none to 5');
    expect(describeActivity({ kind: 'comment', text: 'hi' })).toBe('commented: hi');
    const html = renderToString(<Activity activity={[{ kind: 'change', at: '2026-06-01T00:00:00Z', by: me, field: 'created' }]} />);
    expect(html).toContain('Olivia Ray');
  });
});

describe('My Day', () => {
  it('orders overdue first, then priority', () => {
    expect(orderForFocus(tasks.filter((t) => t._id !== 'e')).map((t) => t.key)).toEqual(['N-3', 'N-1', 'N-2', 'N-4']);
  });

  it('shows only my work, a focus item, and keeps blocked issues apart', () => {
    const html = inRouter(<MyDay tasks={tasks} userId="me" byId={byId} canEdit onUpdate={async () => {}} onOpen={() => {}} />);
    expect(html).toContain('Focus on');
    expect(html).toContain('N-3');
    expect(html).toContain('Waiting on others');
    expect(html).toContain('Login page');
    expect(html).not.toContain('Not mine');
    expect(html).toContain('Send to review'); // N-1 is in progress
  });

  it('says so when nothing is assigned', () => {
    expect(inRouter(<MyDay tasks={[]} userId="me" byId={new Map()} canEdit onUpdate={async () => {}} onOpen={() => {}} />)).toContain('Nothing is assigned to you');
  });
});

describe('quick create and board', () => {
  it('renders the one-line creator', () => {
    const html = renderToString(<QuickCreate members={[{ user: me }]} onCreate={async () => {}} />);
    expect(html).toContain('Quick create');
    expect(html).toContain('disabled');
  });

  it('marks cards that wait on an unfinished issue as blocked', () => {
    const html = inRouter(<Board tasks={tasks} allTasks={tasks} canEdit onUpdate={() => {}} onOpen={() => {}} onCreate={() => {}} />);
    expect(html.match(/>Blocked</g)).toHaveLength(1);
  });
});
