import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import { buildBurndown, buildVelocity, summarizeSprint } from '../utils/reports.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

jest.setTimeout(120000);

describe('buildBurndown (pure)', () => {
  // 5-day sprint: Mon 2030-01-07 .. Fri 2030-01-11, committed 10 points
  const sprint = {
    startDate: '2030-01-07',
    endDate: '2030-01-11',
    startedAt: '2030-01-07T09:00:00Z',
    committedPoints: 10,
    committedIssues: 3,
  };
  const issues = [
    { storyPoints: 5, status: 'done', completedAt: '2030-01-08T12:00:00Z', updatedAt: '2030-01-08T12:00:00Z' },
    { storyPoints: 3, status: 'done', completedAt: '2030-01-10T12:00:00Z', updatedAt: '2030-01-10T12:00:00Z' },
    { storyPoints: 2, status: 'todo', updatedAt: '2030-01-07T10:00:00Z' },
    // scope creep: added on Wednesday
    { storyPoints: 4, status: 'todo', sprintAddedAt: '2030-01-09T10:00:00Z', updatedAt: '2030-01-09T10:00:00Z' },
  ];

  it('tracks remaining work, scope changes and the ideal line', () => {
    const { points } = buildBurndown(sprint, issues, new Date('2030-01-11T18:00:00Z'));
    expect(points.days.map((d) => d.date)).toEqual([
      '2030-01-07', '2030-01-08', '2030-01-09', '2030-01-10', '2030-01-11',
    ]);
    expect(points.days.map((d) => d.remaining)).toEqual([10, 5, 9, 6, 6]);
    expect(points.days.map((d) => d.scope)).toEqual([10, 10, 14, 14, 14]);
    expect(points.days.map((d) => d.ideal)).toEqual([10, 7.5, 5, 2.5, 0]);
    expect(points).toMatchObject({ committed: 10, scope: 14, completed: 8, remaining: 6 });
  });

  it('can count issues instead of points', () => {
    const { issues: byCount } = buildBurndown(sprint, issues, new Date('2030-01-11T18:00:00Z'));
    expect(byCount.days.map((d) => d.remaining)).toEqual([3, 2, 3, 2, 2]);
    expect(byCount.committed).toBe(3);
  });

  it('leaves days after "now" empty', () => {
    const { points } = buildBurndown(sprint, issues, new Date('2030-01-08T20:00:00Z'));
    expect(points.days.map((d) => d.remaining)).toEqual([10, 5, null, null, null]);
  });

  it('falls back to updatedAt for legacy done issues without completedAt', () => {
    const legacy = [{ storyPoints: 4, status: 'done', updatedAt: '2030-01-09T08:00:00Z' }];
    const { points } = buildBurndown({ ...sprint, committedPoints: undefined }, legacy, new Date('2030-01-11T00:00:00Z'));
    expect(points.committed).toBe(4);
    expect(points.days.map((d) => d.remaining).slice(0, 3)).toEqual([4, 4, 0]);
  });

  it('handles a one-day sprint', () => {
    const { points } = buildBurndown({ ...sprint, endDate: '2030-01-07' }, issues, new Date('2030-01-07T20:00:00Z'));
    expect(points.days).toHaveLength(1);
    expect(points.days[0].ideal).toBe(10);
  });
});

describe('summaries', () => {
  it('summarizeSprint totals points and issues', () => {
    expect(
      summarizeSprint([
        { storyPoints: 5, status: 'done' },
        { storyPoints: 3, status: 'todo' },
        { status: 'done' },
      ])
    ).toEqual({ totalPoints: 8, completedPoints: 5, totalIssues: 3, completedIssues: 2 });
  });

  it('buildVelocity orders sprints, keeps the latest and averages the recent ones', () => {
    const mk = (name, day, committed, completed) => ({
      _id: name,
      name,
      completedAt: `2030-01-${day}`,
      committedPoints: committed,
      report: { completedPoints: completed, totalPoints: committed, completedIssues: 2, totalIssues: 3 },
    });
    const v = buildVelocity(
      [mk('C', '21', 10, 9), mk('A', '07', 8, 4), mk('B', '14', 6, 5), { _id: 'legacy', name: 'old', completedAt: '2030-01-01' }],
      { limit: 3, averageOver: 2 }
    );
    expect(v.sprints.map((s) => s.name)).toEqual(['A', 'B', 'C']);
    expect(v.averagePoints).toBe(7); // (5 + 9) / 2
    expect(v.averagedOver).toBe(2);
    expect(buildVelocity([])).toMatchObject({ sprints: [], averagePoints: 0 });
  });
});

describe('report endpoints', () => {
  let app;
  let owner;
  let outsider;
  let project;
  const ids = {};
  const as = (u) => ({ Authorization: `Bearer ${u.token}` });
  const post = (url, u, body) => request(app).post(url).set(as(u)).send(body);
  const get = (url, u = owner) => request(app).get(url).set(as(u));

  beforeAll(async () => {
    await connectDB();
    ({ default: app } = await import('../app.js'));
    const reg = async (name, email) =>
      (await request(app).post('/api/auth/register').send({ name, email, password: 'Passw0rdX' })).body;
    owner = await reg('Rita', 'rita@example.com');
    outsider = await reg('Otto', 'otto@example.com');
    project = (await post('/api/projects', owner, { name: 'Reports' })).body;
    ids.s1 = (await post('/api/sprints', owner, { project: project._id, name: 'S1' })).body._id;
    ids.s2 = (await post('/api/sprints', owner, { project: project._id, name: 'S2' })).body._id;
  });

  afterAll(disconnectDB);

  const issue = async (title, points, extra = {}) =>
    (await post('/api/tasks', owner, { project: project._id, title, storyPoints: points, ...extra })).body;

  it('refuses burndown for a planned sprint and for outsiders', async () => {
    expect((await get(`/api/reports/burndown?sprint=${ids.s1}`)).status).toBe(400);
    expect((await get(`/api/reports/burndown?sprint=${ids.s1}`, outsider)).status).toBe(404);
    expect((await get(`/api/reports/velocity?project=${project._id}`, outsider)).status).toBe(404);
  });

  it('snapshots the commitment on start and builds a live burndown', async () => {
    ids.a = (await issue('A', 5, { sprint: ids.s1 }))._id;
    ids.b = (await issue('B', 3, { sprint: ids.s1 }))._id;
    ids.c = (await issue('C', 2, { sprint: ids.s1 }))._id;
    const started = await post(`/api/sprints/${ids.s1}/start`, owner, {});
    expect(started.body.committedPoints).toBe(10);
    expect(started.body.committedIssues).toBe(3);

    await request(app).put(`/api/tasks/${ids.a}`).set(as(owner)).send({ status: 'done' });
    await issue('Late addition', 4, { sprint: ids.s1 });

    const res = await get(`/api/reports/burndown?sprint=${ids.s1}`);
    expect(res.status).toBe(200);
    expect(res.body.sprint.status).toBe('active');
    expect(res.body.points).toMatchObject({ committed: 10, scope: 14, completed: 5, remaining: 9 });
    expect(res.body.points.days[0]).toMatchObject({ ideal: 10, remaining: 9 });
    expect(res.body.points.days.at(-1).remaining).toBeNull();
    expect(res.body.issues).toMatchObject({ committed: 3, scope: 4, completed: 1 });
  });

  it('reopening an issue removes it from the completed total', async () => {
    await request(app).put(`/api/tasks/${ids.b}`).set(as(owner)).send({ status: 'done' });
    await request(app).put(`/api/tasks/${ids.b}`).set(as(owner)).send({ status: 'todo' });
    const res = await get(`/api/reports/burndown?sprint=${ids.s1}`);
    expect(res.body.points.completed).toBe(5);
  });

  it('keeps the burndown of a completed sprint even after open issues move on', async () => {
    const done = await post(`/api/sprints/${ids.s1}/complete`, owner, { moveTo: ids.s2 });
    expect(done.status).toBe(200);
    expect(done.body.sprint.report).toBeUndefined();
    const res = await get(`/api/reports/burndown?sprint=${ids.s1}`);
    expect(res.body.sprint.status).toBe('completed');
    expect(res.body.points).toMatchObject({ committed: 10, scope: 14, completed: 5 });
  });

  it('reports velocity for completed sprints only', async () => {
    const res = await get(`/api/reports/velocity?project=${project._id}`);
    expect(res.status).toBe(200);
    expect(res.body.sprints).toHaveLength(1);
    expect(res.body.sprints[0]).toMatchObject({ name: 'S1', committedPoints: 10, completedPoints: 5, completedIssues: 1 });
    expect(res.body.averagePoints).toBe(5);
    const list = await get(`/api/sprints?project=${project._id}`);
    expect(list.body.every((s) => s.report === undefined)).toBe(true);
  });
});
