import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

jest.setTimeout(120000);

let app;
let owner;
let member;
let viewer;
let outsider;
let project;
let issue;

const as = (u) => ({ Authorization: `Bearer ${u.token}` });
const put = (u, body) => request(app).put(`/api/tasks/${issue._id}`).set(as(u)).send(body);

beforeAll(async () => {
  await connectDB();
  ({ default: app } = await import('../app.js'));
  const reg = async (name, email) =>
    (await request(app).post('/api/auth/register').send({ name, email, password: 'Passw0rdX' })).body;
  owner = await reg('Owen', 'owen@example.com');
  member = await reg('Mina', 'mina@example.com');
  viewer = await reg('Vera', 'vera@example.com');
  outsider = await reg('Otis', 'otis@example.com');
  project = (await request(app).post('/api/projects').set(as(owner)).send({ name: 'Labels Lab' })).body;
  for (const [u, role] of [[member, 'member'], [viewer, 'viewer']]) {
    await request(app).post(`/api/projects/${project._id}/members`).set(as(owner)).send({ email: u.email, role });
  }
  issue = (await request(app).post('/api/tasks').set(as(owner)).send({ project: project._id, title: 'Tag me', tags: ['backend'] })).body;
});

afterAll(disconnectDB);

describe('labels', () => {
  it('can be set when creating an issue', () => {
    expect(issue.tags).toEqual(['backend']);
  });

  it('can be changed at any time by any member who can edit', async () => {
    expect((await put(member, { tags: ['backend', 'urgent-fix'] })).body.tags).toEqual(['backend', 'urgent-fix']);
    expect((await put(owner, { tags: ['frontend'] })).body.tags).toEqual(['frontend']);
    expect((await put(member, { tags: [] })).body.tags).toEqual([]);
  });

  it('are validated: format, duplicates and a maximum of ten', async () => {
    expect((await put(owner, { tags: ['Has Space'] })).status).toBe(400);
    expect((await put(owner, { tags: ['a'] })).status).toBe(400);
    expect((await put(owner, { tags: ['dup', 'dup'] })).status).toBe(400);
    expect((await put(owner, { tags: Array.from({ length: 11 }, (_, i) => `label-${i}`) })).status).toBe(400);
    expect((await put(owner, { tags: Array.from({ length: 10 }, (_, i) => `label-${i}`) })).status).toBe(200);
  });

  it('cannot be changed by viewers or outsiders', async () => {
    expect((await put(viewer, { tags: ['nope'] })).status).toBe(403);
    expect((await put(outsider, { tags: ['nope'] })).status).toBe(404);
  });
});

describe('reporter', () => {
  it('defaults to whoever created the issue', () => {
    expect(issue.reporter.name).toBe('Owen');
  });

  it('can be changed at any time to another teammate', async () => {
    const res = await put(owner, { reporter: member._id });
    expect(res.status).toBe(200);
    expect(res.body.reporter.name).toBe('Mina');
    expect((await put(member, { reporter: owner._id })).body.reporter.name).toBe('Owen');
  });

  it('must always be a member of the project team', async () => {
    expect((await put(owner, { reporter: outsider._id })).status).toBe(400);
    expect((await put(owner, { reporter: null })).status).toBe(400);
    expect((await put(owner, { reporter: 'not-an-id' })).status).toBe(400);
  });

  it('cannot be changed by a viewer', async () => {
    expect((await put(viewer, { reporter: viewer._id })).status).toBe(403);
  });
});
