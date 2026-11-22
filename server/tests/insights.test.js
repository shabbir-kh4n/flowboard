import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  weeklyThroughput,
  simulateWeeks,
  mulberry32,
  buildForecast,
  buildHealth,
  buildWorkload,
  buildGraph,
  buildFlow,
  buildStandup,
  buildRetro,
  statusAt,
  buildTimeTravel,
} from '../utils/insights.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';
jest.setTimeout(120000);

const NOW = new Date('2026-06-30T12:00:00Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();
const issue = (id, extra = {}) => ({ _id: id, key: `X-${id}`, title: `Issue ${id}`, type: 'task', status: 'todo', createdAt: daysAgo(40), updatedAt: daysAgo(1), ...extra });

describe('forecast', () => {
  const done = (id, ago) => issue(id, { status: 'done', completedAt: daysAgo(ago) });

  it('counts finished leaf issues per week and skips empty leading weeks', () => {
    const issues = [done('a', 1), done('b', 2), done('c', 9), issue('e', { type: 'epic', status: 'done', completedAt: daysAgo(1) })];
    expect(weeklyThroughput(issues, NOW, 12)).toEqual([1, 2]);
  });

  it('simulates deterministically and a bigger backlog takes longer', () => {
    const small = simulateWeeks([2, 3, 4], 5, { rng: mulberry32(1) });
    const big = simulateWeeks([2, 3, 4], 50, { rng: mulberry32(1) });
    expect(small[Math.floor(small.length / 2)]).toBeLessThan(big[Math.floor(big.length / 2)]);
    expect(simulateWeeks([2, 3, 4], 0)).toEqual(Array(2000).fill(0));
  });

  it('reports not-ready when there is too little history', () => {
    expect(buildForecast([issue('a')], NOW).ready).toBe(false);
  });

  it('forecasts the backlog and each epic with rising confidence dates', () => {
    const issues = [
      issue('epic', { type: 'epic' }),
      ...[1, 2, 3, 8, 9, 10, 15, 16].map((ago, n) => done(`d${n}`, ago)),
      ...Array.from({ length: 12 }, (_, n) => issue(`o${n}`, { parent: 'epic' })),
    ];
    const f = buildForecast(issues, NOW);
    expect(f.ready).toBe(true);
    expect(f.project.remaining).toBe(12);
    expect(f.project.p50.weeks).toBeLessThanOrEqual(f.project.p85.weeks);
    expect(f.project.p85.weeks).toBeLessThanOrEqual(f.project.p95.weeks);
    expect(f.epics).toHaveLength(1);
    expect(f.epics[0].key).toBe('X-epic');
  });
});

describe('sprint health', () => {
  const sprint = { startDate: daysAgo(10), endDate: daysAgo(-4), committedPoints: 10, committedIssues: 4 };

  it('scores a sprint on track as healthy', () => {
    const issues = [
      issue('1', { status: 'done', storyPoints: 5, assignee: 'u' }),
      issue('2', { status: 'done', storyPoints: 3, assignee: 'u' }),
      issue('3', { status: 'in-progress', storyPoints: 2, assignee: 'u' }),
    ];
    const h = buildHealth(sprint, issues, NOW);
    expect(h.level).toBe('healthy');
    expect(h.score).toBeGreaterThanOrEqual(75);
  });

  it('flags lagging pace, scope creep, stuck, blocked and unassigned work', () => {
    const issues = [
      issue('1', { status: 'todo', storyPoints: 8, blockedBy: ['2'] }),
      issue('2', { status: 'review', storyPoints: 8, updatedAt: daysAgo(9) }),
      issue('3', { status: 'todo', storyPoints: 8 }),
      issue('4', { status: 'todo', storyPoints: 8 }),
    ];
    const h = buildHealth(sprint, issues, NOW);
    expect(h.level).not.toBe('healthy');
    expect(h.warnings.join(' ')).toMatch(/Behind plan/);
    expect(h.warnings.join(' ')).toMatch(/X-2 has sat in Review for 9 days/);
    expect(h.warnings.join(' ')).toMatch(/X-1 is blocked by X-2/);
    expect(h.factors.find((f) => f.id === 'scope').penalty).toBeGreaterThan(0);
  });
});

describe('workload', () => {
  const members = [{ _id: 'a', name: 'Ana' }, { _id: 'b', name: 'Ben' }, { _id: 'c', name: 'Cy' }];

  it('finds the overloaded person and proposes moving a not-started issue to someone lighter', () => {
    const issues = [
      ...Array.from({ length: 5 }, (_, n) => issue(`a${n}`, { assignee: 'a', storyPoints: 5, status: n < 3 ? 'in-progress' : 'todo', priority: n === 4 ? 'low' : 'high' })),
      issue('b1', { assignee: 'b', storyPoints: 2, status: 'todo' }),
      issue('c1', { assignee: 'c', storyPoints: 3, status: 'todo' }),
    ];
    const w = buildWorkload(issues, members, NOW);
    expect(w.people[0].user.name).toBe('Ana');
    expect(w.people[0].status).toBe('overloaded');
    expect(w.suggestions).toHaveLength(1);
    expect(w.suggestions[0].from.name).toBe('Ana');
    expect(['Ben', 'Cy']).toContain(w.suggestions[0].to.name);
    expect(w.suggestions[0].issue.key).toBe('X-a4'); // lowest priority, not started
  });

  it('suggests nothing when the load is even', () => {
    const issues = members.map((m, n) => issue(`i${n}`, { assignee: m._id, storyPoints: 3 }));
    expect(buildWorkload(issues, members, NOW).suggestions).toEqual([]);
  });
});

describe('dependency graph', () => {
  const issues = [
    issue('a', { status: 'in-progress' }),
    issue('b', { blockedBy: ['a'] }),
    issue('c', { blockedBy: ['b'] }),
    issue('d', { blockedBy: ['a'] }),
    issue('z', { status: 'done' }),
    issue('y', { blockedBy: ['z'] }),
  ];

  it('counts what waits behind each blocker and finds the critical path', () => {
    const g = buildGraph(issues);
    expect(g.topBlockers[0]).toMatchObject({ key: 'X-a', waiting: 3 });
    expect(g.critical).toEqual(['a', 'b', 'c']);
    expect(g.blockedCount).toBe(3);
  });

  it('does not treat a finished blocker as blocking and layers nodes left to right', () => {
    const g = buildGraph(issues);
    expect(g.nodes.find((n) => n._id === 'y').blockedNow).toBe(false);
    expect(g.nodes.find((n) => n._id === 'a').layer).toBe(0);
    expect(g.nodes.find((n) => n._id === 'c').layer).toBe(2);
  });
});

describe('flow', () => {
  it('reports lead time percentiles, cumulative flow and stale work', () => {
    const issues = [
      issue('1', { status: 'done', createdAt: daysAgo(30), completedAt: daysAgo(20) }),
      issue('2', { status: 'done', createdAt: daysAgo(30), completedAt: daysAgo(10) }),
      issue('3', { status: 'done', createdAt: daysAgo(30), completedAt: daysAgo(2) }),
      issue('4', { status: 'in-progress', updatedAt: daysAgo(8) }),
    ];
    const f = buildFlow(issues, NOW);
    expect(f.leadTime.p50).toBe(20);
    expect(f.leadTime.sample).toBe(3);
    expect(f.cfd).toHaveLength(60);
    expect(f.cfd[59]).toMatchObject({ done: 3, open: 1 });
    expect(f.ageing[0]).toMatchObject({ key: 'X-4', days: 8, stale: true });
    expect(f.wip).toBe(1);
  });
});

describe('stand-up and retro', () => {
  it('groups recent activity and blockers and renders copyable text', () => {
    const issues = [
      issue('1', { status: 'done', completedAt: daysAgo(0.5), assigneeName: 'Ana' }),
      issue('2', { status: 'in-progress', assigneeName: 'Ben', history: [{ field: 'status', to: 'in-progress', at: daysAgo(0.4) }] }),
      issue('3', { blockedBy: ['2'], assigneeName: 'Cy' }),
      issue('4', { dueDate: daysAgo(2) }),
    ];
    const s = buildStandup(issues, NOW, 1);
    const titles = Object.fromEntries(s.sections.map((x) => [x.title, x.items.map((i) => i.key)]));
    expect(titles.Finished).toEqual(['X-1']);
    expect(titles.Started).toEqual(['X-2']);
    expect(titles.Blocked).toEqual(['X-3']);
    expect(titles['Due soon or overdue']).toEqual(['X-4']);
    expect(s.text).toContain('- X-1 Issue 1 (Ana)');
  });

  it('writes a retro with wins, problems and actions', () => {
    const sprint = {
      _id: 's', name: 'Sprint 1', status: 'completed', startedAt: daysAgo(14), committedPoints: 10, committedIssues: 3,
      report: { totalPoints: 20, completedPoints: 8, totalIssues: 5 },
    };
    const issues = [
      issue('1', { status: 'done', storyPoints: 5, assigneeName: 'Ana', completedAt: daysAgo(5), createdAt: daysAgo(40) }),
      issue('2', { status: 'done', storyPoints: 3, assigneeName: 'Ana', type: 'bug', completedAt: daysAgo(6), createdAt: daysAgo(8) }),
    ];
    const r = buildRetro(sprint, issues, NOW);
    expect(r.stats).toMatchObject({ completedPoints: 8, scopePoints: 20, carried: 3 });
    expect(r.contributors[0].name).toBe('Ana');
    expect(r.toImprove.join(' ')).toMatch(/Only 40%/);
    expect(r.toImprove.join(' ')).toMatch(/grew from 10 to 20/);
    expect(r.slowest[0].key).toBe('X-1');
    expect(r.actions.length).toBeGreaterThan(0);
  });
});

describe('time travel', () => {
  const history = [
    { field: 'status', to: 'in-progress', at: daysAgo(20) },
    { field: 'status', to: 'done', at: daysAgo(10) },
  ];

  it('rebuilds status from the audit trail', () => {
    const i = issue('1', { status: 'done', completedAt: daysAgo(10), history, createdAt: daysAgo(30) });
    expect(statusAt(i, daysAgo(40))).toBeNull();
    expect(statusAt(i, daysAgo(25))).toBe('todo');
    expect(statusAt(i, daysAgo(15))).toBe('in-progress');
    expect(statusAt(i, daysAgo(5))).toBe('done');
  });

  it('falls back to timestamps for issues without history', () => {
    const doneLater = issue('2', { status: 'done', completedAt: daysAgo(3), createdAt: daysAgo(30) });
    expect(statusAt(doneLater, daysAgo(10))).toBe('todo');
    expect(statusAt(doneLater, daysAgo(1))).toBe('done');
  });

  it('counts the board on a past date', () => {
    const issues = [
      issue('1', { status: 'done', completedAt: daysAgo(10), createdAt: daysAgo(30) }),
      issue('2', { createdAt: daysAgo(2) }),
    ];
    const t = buildTimeTravel(issues, new Date(daysAgo(5)));
    expect(t.issues).toHaveLength(1);
    expect(t.counts.done).toBe(1);
  });
});

describe('insight and dependency API', () => {
  let app;
  let owner;
  let other;
  let project;
  const as = (u) => ({ Authorization: `Bearer ${u.token}` });
  const make = async (title, extra = {}) =>
    (await request(app).post('/api/tasks').set(as(owner)).send({ project: project._id, title, ...extra })).body;

  beforeAll(async () => {
    await connectDB();
    ({ default: app } = await import('../app.js'));
    const reg = async (name, email) =>
      (await request(app).post('/api/auth/register').send({ name, email, password: 'Passw0rdX' })).body;
    owner = await reg('Ola', 'ola@example.com');
    other = await reg('Ozzy', 'ozzy@example.com');
    project = (await request(app).post('/api/projects').set(as(owner)).send({ name: 'Insight Lab' })).body;
  });
  afterAll(disconnectDB);

  it('links issues, rejects self links and circular dependencies', async () => {
    const a = await make('A');
    const b = await make('B');
    const c = await make('C');
    const link = (t, ids) => request(app).put(`/api/tasks/${t._id}`).set(as(owner)).send({ blockedBy: ids });
    expect((await link(b, [a._id])).body.blockedBy).toEqual([a._id]);
    expect((await link(c, [b._id])).status).toBe(200);
    expect((await link(a, [a._id])).status).toBe(400);
    const cycle = await link(a, [c._id]);
    expect(cycle.status).toBe(400);
    expect(cycle.body.message).toMatch(/circular/);
    expect((await link(a, ['not-an-id'])).status).toBe(400);

    const graph = (await request(app).get(`/api/insights/graph?project=${project._id}`).set(as(owner))).body;
    expect(graph.critical).toEqual([a._id, b._id, c._id]);
    expect(graph.topBlockers[0].waiting).toBe(2);
  });

  it('records an audit trail and merges it into the activity feed', async () => {
    const t = await make('Trail');
    await request(app).put(`/api/tasks/${t._id}`).set(as(owner)).send({ status: 'in-progress', storyPoints: 3 });
    await request(app).post(`/api/tasks/${t._id}/comments`).set(as(owner)).send({ body: 'hello' });
    const feed = (await request(app).get(`/api/tasks/${t._id}/activity`).set(as(owner))).body;
    const fields = feed.filter((e) => e.kind === 'change').map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['created', 'status', 'points']));
    expect(feed.some((e) => e.kind === 'comment' && e.text === 'hello')).toBe(true);
    const status = feed.find((e) => e.field === 'status');
    expect(status).toMatchObject({ from: 'todo', to: 'in-progress' });
  });

  it('logs decisions per issue and project-wide', async () => {
    const t = await make('Choose db');
    const res = await request(app).post(`/api/tasks/${t._id}/decisions`).set(as(owner)).send({ text: 'Use Postgres', why: 'Need joins' });
    expect(res.status).toBe(201);
    expect(res.body[0]).toMatchObject({ text: 'Use Postgres', why: 'Need joins' });
    expect((await request(app).post(`/api/tasks/${t._id}/decisions`).set(as(owner)).send({ text: '' })).status).toBe(400);
    const log = (await request(app).get(`/api/tasks/decisions?project=${project._id}`).set(as(owner))).body;
    expect(log[0].issue.key).toBe(t.key);
    const gone = await request(app).delete(`/api/tasks/${t._id}/decisions/${res.body[0]._id}`).set(as(owner));
    expect(gone.body).toEqual([]);
  });

  it('serves every insight to team members only', async () => {
    for (const path of ['forecast', 'workload', 'flow', 'graph', 'standup', 'health']) {
      const ok = await request(app).get(`/api/insights/${path}?project=${project._id}`).set(as(owner));
      expect(ok.status).toBe(200);
      const denied = await request(app).get(`/api/insights/${path}?project=${project._id}`).set(as(other));
      expect(denied.status).toBe(404);
    }
    const tt = await request(app).get(`/api/insights/timetravel?project=${project._id}&date=2020-01-01`).set(as(owner));
    expect(tt.body.issues).toEqual([]);
    expect((await request(app).get(`/api/insights/timetravel?project=${project._id}&date=nope`).set(as(owner))).status).toBe(400);
  });
});
