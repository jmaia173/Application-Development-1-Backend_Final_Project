const express = require('express');
const request = require('supertest');
const requireCsrfHeader = require('../middleware/csrf');
const { app: realApp } = require('../app');

// Minimal app that isolates the middleware.
const makeApp = () => {
  const app = express();
  app.use(express.json());
  app.use(requireCsrfHeader);
  app.all('/echo', (req, res) => res.json({ ok: true }));
  return app;
};

describe('requireCsrfHeader middleware', () => {
  const app = makeApp();

  it('allows safe methods without the header', async () => {
    await request(app).get('/echo').expect(200);
    await request(app).head('/echo').expect(200);
  });

  it('rejects POST, PUT, PATCH and DELETE without the header', async () => {
    for (const method of ['post', 'put', 'patch', 'delete']) {
      const res = await request(app)[method]('/echo').expect(403);
      expect(res.body.error).toBe('Missing or invalid CSRF header');
    }
  });

  it('rejects a wrong header value', async () => {
    await request(app).post('/echo').set('X-Requested-With', 'XMLHttpRequest').expect(403);
  });

  it('allows writes with the correct header', async () => {
    for (const method of ['post', 'put', 'patch', 'delete']) {
      await request(app)[method]('/echo').set('X-Requested-With', 'pitchboard').expect(200);
    }
  });
});

describe('real app: CSRF and CORS wiring', () => {
  it('serves the health check without the header', async () => {
    await request(realApp).get('/').expect(200);
  });

  it('rejects a login POST without the header', async () => {
    const res = await request(realApp)
      .post('/auth/login')
      .send({ email: 'a@b.com', password: 'x' })
      .expect(403);
    expect(res.body.error).toBe('Missing or invalid CSRF header');
  });

  const preflight = (origin) =>
    request(realApp)
      .options('/teams')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'GET');

  it('allows the production and alias Vercel origins and localhost', async () => {
    for (const origin of [
      'https://pitchboard-league-tracker.vercel.app',
      'https://pitchboard-league-tracker-git-main-joao-paulo-maias-projects.vercel.app',
      'http://localhost:5173',
    ]) {
      const res = await preflight(origin);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
  });

  it('blocks other origins, including other Vercel apps', async () => {
    for (const origin of [
      'https://evil-app.vercel.app',
      'https://pitchboard-league-tracker.vercel.app.evil.com',
      'https://example.com',
    ]) {
      const res = await preflight(origin);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    }
  });
});
