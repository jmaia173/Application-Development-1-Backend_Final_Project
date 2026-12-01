const request = require('supertest');
const { setupDatabase, User, Team, Game } = require('../database');
const createTestApp = require('./testApp');

process.env.JWT_SECRET = 'testsecret';
const app = createTestApp();

const as = (role, id) => ({ 'x-test-role': role, 'x-test-user-id': String(id) });
const admin = as('admin', 1);
const coach = as('coach', 2);
const otherCoach = as('coach', 3);
const fan = as('fan', 4);

let game;
let futureGame;

beforeAll(async () => {
  await setupDatabase();
  await User.create({ name: 'Admin', email: 'admin@test.com', password: 'x', role: 'admin' });
  await User.create({ name: 'Coach', email: 'coach@test.com', password: 'x', role: 'coach' });
  await User.create({ name: 'Other Coach', email: 'coach2@test.com', password: 'x', role: 'coach' });
  await User.create({ name: 'Fan', email: 'fan@test.com', password: 'x', role: 'fan' });

  const home = await Team.create({ name: 'Home FC', homeLocation: 'Ashland' });
  const away = await Team.create({ name: 'Away FC', homeLocation: 'Medford' });
  game = await Game.create({
    date: '2026-01-01', location: 'Field 1', homeScore: 1, awayScore: 1,
    homeTeamId: home.id, awayTeamId: away.id
  });
  futureGame = await Game.create({
    date: '2099-01-01', location: 'Field 2', homeScore: 0, awayScore: 0,
    homeTeamId: home.id, awayTeamId: away.id
  });
});

describe('Reports API', () => {
  let reportId;

  test('POST /reports - coach submits a pending report', async () => {
    const res = await request(app).post('/reports').set(coach)
      .send({ gameId: game.id, homeScore: 3, awayScore: 2, notes: '  Late winner  ' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('status', 'pending');
    expect(res.body).toHaveProperty('reporterId', 2);
    expect(res.body).toHaveProperty('notes', 'Late winner');
    reportId = res.body.id;
  });

  test('submitting a report does not change the game', async () => {
    const res = await request(app).get(`/games/${game.id}`);
    expect(res.body).toHaveProperty('homeScore', 1);
    expect(res.body).toHaveProperty('awayScore', 1);
  });

  test('POST /reports - fan is forbidden', async () => {
    const res = await request(app).post('/reports').set(fan)
      .send({ gameId: game.id, homeScore: 1, awayScore: 0 });
    expect(res.statusCode).toBe(403);
  });

  test('POST /reports - rejects negative and non-integer scores', async () => {
    const negative = await request(app).post('/reports').set(coach)
      .send({ gameId: game.id, homeScore: -1, awayScore: 0 });
    expect(negative.statusCode).toBe(400);
    const decimal = await request(app).post('/reports').set(coach)
      .send({ gameId: game.id, homeScore: 1.5, awayScore: 0 });
    expect(decimal.statusCode).toBe(400);
  });

  test('POST /reports - rejects notes over 500 characters', async () => {
    const res = await request(app).post('/reports').set(coach)
      .send({ gameId: game.id, homeScore: 1, awayScore: 0, notes: 'x'.repeat(501) });
    expect(res.statusCode).toBe(400);
  });

  test('POST /reports - 404 for unknown game', async () => {
    const res = await request(app).post('/reports').set(coach)
      .send({ gameId: 9999, homeScore: 1, awayScore: 0 });
    expect(res.statusCode).toBe(404);
  });

  test('POST /reports - rejects reports for future games', async () => {
    const res = await request(app).post('/reports').set(coach)
      .send({ gameId: futureGame.id, homeScore: 1, awayScore: 0 });
    expect(res.statusCode).toBe(400);
  });

  test('GET /reports - coach sees only their own reports', async () => {
    const mine = await request(app).get('/reports').set(coach);
    expect(mine.statusCode).toBe(200);
    expect(mine.body).toHaveLength(1);
    const theirs = await request(app).get('/reports').set(otherCoach);
    expect(theirs.body).toHaveLength(0);
  });

  test('GET /reports - admin sees all and can filter by status', async () => {
    const all = await request(app).get('/reports').set(admin);
    expect(all.body).toHaveLength(1);
    const approved = await request(app).get('/reports?status=approved').set(admin);
    expect(approved.body).toHaveLength(0);
    const invalid = await request(app).get('/reports?status=bogus').set(admin);
    expect(invalid.statusCode).toBe(400);
  });

  test('GET /reports - fan is forbidden', async () => {
    const res = await request(app).get('/reports').set(fan);
    expect(res.statusCode).toBe(403);
  });

  test('PUT /reports/:id/approve - coach is forbidden', async () => {
    const res = await request(app).put(`/reports/${reportId}/approve`).set(coach);
    expect(res.statusCode).toBe(403);
  });

  test('PUT /reports/:id/approve - admin approves and the game updates', async () => {
    const res = await request(app).put(`/reports/${reportId}/approve`).set(admin);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('status', 'approved');
    expect(res.body).toHaveProperty('reviewerId', 1);
    const updated = await request(app).get(`/games/${game.id}`);
    expect(updated.body).toHaveProperty('homeScore', 3);
    expect(updated.body).toHaveProperty('awayScore', 2);
  });

  test('PUT /reports/:id/approve - cannot review twice', async () => {
    const res = await request(app).put(`/reports/${reportId}/approve`).set(admin);
    expect(res.statusCode).toBe(409);
  });

  test('PUT /reports/:id/reject - rejected report leaves the game unchanged', async () => {
    const created = await request(app).post('/reports').set(coach)
      .send({ gameId: game.id, homeScore: 9, awayScore: 9 });
    const res = await request(app).put(`/reports/${created.body.id}/reject`).set(admin);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('status', 'rejected');
    const unchanged = await request(app).get(`/games/${game.id}`);
    expect(unchanged.body).toHaveProperty('homeScore', 3);
    expect(unchanged.body).toHaveProperty('awayScore', 2);
  });

  test('PUT /reports/:id/approve - 404 for unknown report', async () => {
    const res = await request(app).put('/reports/9999/approve').set(admin);
    expect(res.statusCode).toBe(404);
  });
});
