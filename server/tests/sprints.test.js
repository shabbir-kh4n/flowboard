import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

jest.setTimeout(120000);

let app;
let owner;
let viewer;
let project;
const ids = {};

const as = (u) => ({ Authorization: `Bearer ${u.token}` });
const post = (url, u, body) => request(app).post(url).set(as(u)).send(body);
const put = (url, u, body) => request(app).put(url).set(as(u)).send(body);
const issue = (body) => post('/api/tasks', owner, { project: project._id, ...body });
const tasks = async (query) =>
  (await request(app).get(`/api/tasks?project=${project._id}${query}`).set(as(owner))).body;

beforeAll(async () => {
  await connectDB();
  ({ default: app } = await import('../app.js'));
  const reg = async (name, email) =>
    (await request(app).post('/api/auth/register').send({ name, email, password: 'Passw0rdX' })).body;
  owner = await reg('Olivia', 'olivia@example.com');
  viewer = await reg('Vic', 'vic@example.com');
  project = (await post('/api/projects', owner, { name: 'Sprint Land' })).body;
  await post(`/api/projects/${project._id}/members`, owner, { email: 'vic@example.com', role: 'viewer' });
});

afterAll(disconnectDB);

describe('sprint lifecycle', () => {
  it('creates sprints with a default name and validates input', async () => {
    const s1 = await post('/api/sprints', owner, { project: project._id });
    expect(s1.status).toBe(201);
    expect(s1.body.name).toBe('SL Sprint 1');
    expect(s1.body.status).toBe('planned');
    ids.s1 = s1.body._id;
    expect((await post('/api/sprints', owner, { project: project._id, name: ' ' })).status).toBe(400);
    expect((await post('/api/sprints', owner, { project: project._id, startDate: '2025-02-02', endDate: '2025-01-01' })).status).toBe(400);
    expect((await post('/api/sprints', viewer, { project: project._id })).status).toBe(403);
    ids.s2 = (await post('/api/sprints', owner, { project: project._id, name: 'Next up' })).body._id;
  });

  it('adds issues with story points, and sub-tasks follow their parent', async () => {
    const story = await issue({ type: 'story', title: 'Login', sprint: ids.s1, storyPoints: 5 });
    expect(story.status).toBe(201);
    expect(story.body.sprint).toBe(ids.s1);
    ids.story = story.body._id;
    const sub = await issue({ type: 'subtask', title: 'Form', parent: ids.story });
    expect(sub.body.sprint).toBe(ids.s1); // inherited
    ids.sub = sub.body._id;
    ids.open = (await issue({ type: 'task', title: 'Unfinished', sprint: ids.s1, storyPoints: 3 })).body._id;
    ids.backlog = (await issue({ type: 'bug', title: 'In backlog' })).body._id;
    expect((await issue({ type: 'epic', title: 'E', sprint: ids.s1 })).status).toBe(400);
    expect((await issue({ title: 'pts', storyPoints: 1.5 })).status).toBe(400);
    expect((await issue({ title: 'pts', storyPoints: 101 })).status).toBe(400);
    expect((await issue({ title: 'x', sprint: '0123456789abcdef01234567' })).status).toBe(400);
  });

  it('moves a story between sprint and backlog, taking sub-tasks along', async () => {
    await put(`/api/tasks/${ids.story}`, owner, { sprint: null });
    expect((await tasks('&sprint=backlog')).map((t) => t.title).sort()).toEqual(['Form', 'In backlog', 'Login']);
    await put(`/api/tasks/${ids.story}`, owner, { sprint: ids.s1 });
    expect((await tasks(`&sprint=${ids.s1}`)).map((t) => t.title).sort()).toEqual(['Form', 'Login', 'Unfinished']);
  });

  it('starts one sprint at a time', async () => {
    const started = await post(`/api/sprints/${ids.s1}/start`, owner, {});
    expect(started.status).toBe(200);
    expect(started.body.status).toBe('active');
    expect(started.body.startDate).toBeTruthy();
    expect(started.body.endDate).toBeTruthy();
    expect((await post(`/api/sprints/${ids.s2}/start`, owner, {})).status).toBe(400);
    expect((await post(`/api/sprints/${ids.s1}/start`, owner, {})).status).toBe(400);
  });

  it('completes the sprint, moving unfinished issues on', async () => {
    await put(`/api/tasks/${ids.story}`, owner, { status: 'done' });
    await put(`/api/tasks/${ids.sub}`, owner, { status: 'done' });
    expect((await post(`/api/sprints/${ids.s2}/complete`, owner, {})).status).toBe(400); // not active
    expect((await post(`/api/sprints/${ids.s1}/complete`, owner, { moveTo: ids.s1 })).status).toBe(400);
    const done = await post(`/api/sprints/${ids.s1}/complete`, owner, { moveTo: ids.s2 });
    expect(done.status).toBe(200);
    expect(done.body.moved).toBe(1);
    expect(done.body.sprint.status).toBe('completed');
    expect((await tasks(`&sprint=${ids.s2}`)).map((t) => t.title)).toEqual(['Unfinished']);
    expect((await tasks(`&sprint=${ids.s1}`)).map((t) => t.title).sort()).toEqual(['Form', 'Login']);
  });

  it('protects completed sprints', async () => {
    expect((await issue({ title: 'late', sprint: ids.s1 })).status).toBe(400);
    expect((await put(`/api/sprints/${ids.s1}`, owner, { name: 'rename' })).status).toBe(400);
    expect((await request(app).delete(`/api/sprints/${ids.s1}`).set(as(owner))).status).toBe(400);
  });

  it('edits and deletes a planned sprint, returning issues to the backlog', async () => {
    const upd = await put(`/api/sprints/${ids.s2}`, owner, { goal: 'Ship it', endDate: '2030-01-01', startDate: '2029-12-01' });
    expect(upd.body.goal).toBe('Ship it');
    expect((await request(app).delete(`/api/sprints/${ids.s2}`).set(as(viewer))).status).toBe(403);
    expect((await request(app).delete(`/api/sprints/${ids.s2}`).set(as(owner))).status).toBe(200);
    expect((await tasks('&sprint=backlog')).map((t) => t.title)).toContain('Unfinished');
    const list = await request(app).get(`/api/sprints?project=${project._id}`).set(as(viewer));
    expect(list.body.map((s) => s.status)).toEqual(['completed']);
  });
});
