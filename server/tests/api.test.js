import { jest } from '@jest/globals';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB = 'true';

let app;
let token;
let projectId;

jest.setTimeout(120000);

beforeAll(async () => {
  await connectDB();
  ({ default: app } = await import('../app.js'));
});

afterAll(disconnectDB);

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('auth', () => {
  it('rejects a weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'weak' });
    expect(res.status).toBe(400);
  });

  it('registers, rejects duplicates, logs in and returns the user', async () => {
    const body = { name: 'Ada', email: 'Ada@Example.com', password: 'Passw0rdX' };
    const reg = await request(app).post('/api/auth/register').send(body);
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.email).toBe('ada@example.com');

    expect((await request(app).post('/api/auth/register').send(body)).status).toBe(400);
    expect(
      (await request(app).post('/api/auth/login').send({ email: body.email, password: 'nope' })).status
    ).toBe(401);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: body.email, password: body.password });
    expect(login.status).toBe(200);
    token = login.body.token;

    const me = await request(app).get('/api/auth/me').set(auth());
    expect(me.status).toBe(200);
    expect(me.body.password).toBeUndefined();
  });

  it('blocks unauthenticated access', async () => {
    expect((await request(app).get('/api/projects')).status).toBe(401);
  });
});

describe('projects and tasks', () => {
  it('creates and lists projects', async () => {
    const bad = await request(app).post('/api/projects').set(auth()).send({ name: 'x' });
    expect(bad.status).toBe(400);
    const res = await request(app).post('/api/projects').set(auth()).send({ name: 'Website redesign' });
    expect(res.status).toBe(201);
    projectId = res.body._id;
    const list = await request(app).get('/api/projects').set(auth());
    expect(list.body).toHaveLength(1);
  });

  it('creates, filters, updates and deletes tasks', async () => {
    const create = await request(app)
      .post('/api/tasks')
      .set(auth())
      .send({ title: 'Write copy', project: projectId, priority: 'high', owner: 'ignored' });
    expect(create.status).toBe(201);
    const id = create.body._id;

    expect(
      (await request(app).post('/api/tasks').set(auth()).send({ title: 't', project: projectId, status: 'bogus' })).status
    ).toBe(400);

    const list = await request(app).get(`/api/tasks?project=${projectId}&status=todo`).set(auth());
    expect(list.body).toHaveLength(1);

    const upd = await request(app).put(`/api/tasks/${id}`).set(auth()).send({ status: 'done' });
    expect(upd.body.status).toBe('done');
    expect((await request(app).put(`/api/tasks/${id}`).set(auth()).send({ status: 'nope' })).status).toBe(400);

    expect((await request(app).delete(`/api/tasks/${id}`).set(auth())).status).toBe(200);
    expect((await request(app).get(`/api/tasks?project=${projectId}`).set(auth())).body).toHaveLength(0);
  });

  it("hides other users' projects", async () => {
    const other = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'Passw0rdX' });
    const res = await request(app)
      .get(`/api/projects/${projectId}`)
      .set({ Authorization: `Bearer ${other.body.token}` });
    expect(res.status).toBe(404);
  });

  it('deletes a project', async () => {
    expect((await request(app).delete(`/api/projects/${projectId}`).set(auth())).status).toBe(200);
  });
});
