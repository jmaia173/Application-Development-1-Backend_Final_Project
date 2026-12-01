const request = require('supertest');
const bcrypt = require('bcryptjs');
const { setupDatabase, User } = require('../database');
const createTestApp = require('./testApp');

process.env.JWT_SECRET = 'testsecret';
const app = createTestApp();
let authToken;

beforeAll(async () => {
  await setupDatabase();
  const hashedPassword = await bcrypt.hash('password123', 10);
  await User.create({ name: 'Test Admin', email: 'admin@test.com', password: hashedPassword, role: 'admin' });
});

describe('Auth API', () => {
  test('POST /auth/register - registers a new user', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'New User',
      email: 'newuser@test.com',
      password: 'password123',
      role: 'coach'
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('name', 'New User');
    expect(res.body).toHaveProperty('role', 'coach');
    expect(res.body).not.toHaveProperty('password');
  });

  test('POST /auth/register - defaults role to fan', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Default Role',
      email: 'default@test.com',
      password: 'password123'
    });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('role', 'fan');
  });

  test('POST /auth/register - rejects self-assigned admin role', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Sneaky',
      email: 'sneaky@test.com',
      password: 'password123',
      role: 'admin'
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error', 'Role must be fan or coach');
  });

  test('POST /auth/register - rejects unknown role', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Bad Role',
      email: 'badrole@test.com',
      password: 'password123',
      role: 'player'
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error', 'Role must be fan or coach');
  });

  test('POST /auth/register - returns 400 when fields missing', async () => {
    const res = await request(app).post('/auth/register').send({ name: 'No Email' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('POST /auth/register - returns 400 for duplicate email', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Duplicate',
      email: 'admin@test.com',
      password: 'password123',
      role: 'fan'
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error', 'Email already in use');
  });

  test('POST /auth/login - logs in with valid credentials', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.com',
      password: 'password123'
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('message', 'Login successful');
    expect(res.body.user).toHaveProperty('role', 'admin');
    authToken = res.body.token;
  });

  test('POST /auth/login - returns 401 for wrong password', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.com',
      password: 'wrongpassword'
    });
    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error', 'Invalid email or password');
  });

  test('POST /auth/login - returns 401 for non-existent email', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'nobody@test.com',
      password: 'password123'
    });
    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error', 'Invalid email or password');
  });

  test('POST /auth/login - returns 400 when fields missing', async () => {
    const res = await request(app).post('/auth/login').send({});
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('POST /auth/logout - logs out successfully with token', async () => {
    const res = await request(app)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
  });
});
