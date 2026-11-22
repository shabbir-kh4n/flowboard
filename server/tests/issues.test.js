import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

jest.setTimeout(120000);

let app;
let owner;
let teammate;
let outsider;
let project;
const ids = {};

const as = (u) => ({ Authorization: `Bearer ${u.token}` });
const register = async (name, email) =>
  (await request(app).post('/api/auth/register').send({ name, email, password: 'Passw0rdX' })).body;
const create = (u, body) =>
  request(app).post('/api/tasks').set(as(u)).send({ project: project._id, ...body });

beforeAll(async () => {
  await connectDB();
  ({ default: app } = await import('../app.js'));
  owner = await register('Olivia', 'olivia@example.com');
  teammate = await register('Tom', 'tom@example.com');
  outsider = await register('Ola', 'ola@example.com');
  project = (await request(app).post('/api/projects').set(as(owner)).send({ name: 'Flowboard' })).body;
});

afterAll(disconnectDB);

describe('team', () => {
  it('derives a project key and gives the owner the admin role', () => {
    expect(project.key).toBe('FLOW');
    expect(project.myRole).toBe('admin');
  });

  it('adds members by email, rejects unknown users and duplicates', async () => {
    const url = `/api/projects/${project._id}/members`;
    expect((await request(app).post(url).set(as(owner)).send({ email: 'nobody@example.com' })).status).toBe(404);
    const ok = await request(app).post(url).set(as(owner)).send({ email: 'tom@example.com', role: 'member' });
    expect(ok.status).toBe(201);
    expect(ok.body).toHaveLength(2);
    expect((await request(app).post(url).set(as(owner)).send({ email: 'tom@example.com' })).status).toBe(400);
    expect((await request(app).post(url).set(as(teammate)).send({ email: 'ola@example.com' })).status).toBe(404);
  });

  it('shows shared projects to members only', async () => {
    expect((await request(app).get('/api/projects').set(as(teammate))).body).toHaveLength(1);
    expect((await request(app).get('/api/projects').set(as(outsider))).body).toHaveLength(0);
  });
});

describe('issue hierarchy', () => {
  it('creates an epic with sequential keys', async () => {
    const epic = await create(owner, { type: 'epic', title: 'Onboarding' });
    expect(epic.status).toBe(201);
    expect(epic.body.key).toBe('FLOW-1');
    ids.epic = epic.body._id;
  });

  it('puts stories under epics and sub-tasks under stories', async () => {
    const story = await create(owner, { type: 'story', title: 'Sign up', parent: ids.epic });
    expect(story.status).toBe(201);
    expect(story.body.key).toBe('FLOW-2');
    ids.story = story.body._id;
    const sub = await create(owner, { type: 'subtask', title: 'Form UI', parent: ids.story });
    expect(sub.status).toBe(201);
    ids.sub = sub.body._id;
  });

  it('rejects invalid parents', async () => {
    expect((await create(owner, { type: 'subtask', title: 'x' })).status).toBe(400);
    expect((await create(owner, { type: 'subtask', title: 'x', parent: ids.epic })).status).toBe(400);
    expect((await create(owner, { type: 'story', title: 'x', parent: ids.story })).status).toBe(400);
    expect((await create(owner, { type: 'epic', title: 'x', parent: ids.epic })).status).toBe(400);
    expect((await create(owner, { type: 'saga', title: 'x' })).status).toBe(400);
  });

  it('assigns only to team members and filters by assignee', async () => {
    expect((await request(app).put(`/api/tasks/${ids.story}`).set(as(owner)).send({ assignee: outsider._id })).status).toBe(400);
    const res = await request(app).put(`/api/tasks/${ids.story}`).set(as(owner)).send({ assignee: teammate._id });
    expect(res.body.assignee.name).toBe('Tom');
    const mine = await request(app).get(`/api/tasks?project=${project._id}&assignee=me`).set(as(teammate));
    expect(mine.body.map((t) => t.key)).toEqual(['FLOW-2']);
    const none = await request(app).get(`/api/tasks?project=${project._id}&assignee=unassigned`).set(as(owner));
    expect(none.body).toHaveLength(2);
    const un = await request(app).put(`/api/tasks/${ids.story}`).set(as(owner)).send({ assignee: null });
    expect(un.body.assignee).toBeUndefined();
  });

  it('supports comments', async () => {
    const res = await request(app).post(`/api/tasks/${ids.story}/comments`).set(as(teammate)).send({ body: 'On it' });
    expect(res.status).toBe(201);
    expect(res.body[0].author.name).toBe('Tom');
    const detail = await request(app).get(`/api/tasks/${ids.story}`).set(as(owner));
    expect(detail.body.comments).toHaveLength(1);
    expect((await request(app).post(`/api/tasks/${ids.story}/comments`).set(as(teammate)).send({ body: '  ' })).status).toBe(400);
  });
});

describe('permissions', () => {
  it('makes viewers read-only', async () => {
    const url = `/api/projects/${project._id}/members/${teammate._id}`;
    expect((await request(app).put(url).set(as(owner)).send({ role: 'viewer' })).status).toBe(200);
    expect((await create(teammate, { title: 'nope' })).status).toBe(403);
    expect((await request(app).get(`/api/tasks?project=${project._id}`).set(as(teammate))).status).toBe(200);
  });

  it('hides tasks from outsiders', async () => {
    expect((await request(app).get(`/api/tasks/${ids.story}`).set(as(outsider))).status).toBe(404);
  });
});

describe('deleting', () => {
  it('removes sub-tasks with their story, and keeps stories when an epic goes', async () => {
    expect((await request(app).delete(`/api/tasks/${ids.epic}`).set(as(owner))).status).toBe(200);
    const story = await request(app).get(`/api/tasks/${ids.story}`).set(as(owner));
    expect(story.body.parent).toBeUndefined();
    await request(app).delete(`/api/tasks/${ids.story}`).set(as(owner));
    expect((await request(app).get(`/api/tasks/${ids.sub}`).set(as(owner))).status).toBe(404);
  });

  it('lets a member leave and unassigns their issues', async () => {
    const t = (await create(owner, { title: 'Leaving soon' })).body;
    await request(app).put(`/api/projects/${project._id}/members/${teammate._id}`).set(as(owner)).send({ role: 'member' });
    await request(app).put(`/api/tasks/${t._id}`).set(as(owner)).send({ assignee: teammate._id });
    const res = await request(app).delete(`/api/projects/${project._id}/members/${teammate._id}`).set(as(teammate));
    expect(res.status).toBe(200);
    expect((await request(app).get(`/api/tasks/${t._id}`).set(as(owner))).body.assignee).toBeUndefined();
  });
});
