const express = require('express');
const errorHandler = require('../middleware/errorHandler');

const createTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Mock user for all test requests: admin id 1 by default.
  // Tests can override with the x-test-role and x-test-user-id headers.
  app.use((req, res, next) => {
    req.user = {
      id: Number(req.headers['x-test-user-id'] || 1),
      role: req.headers['x-test-role'] || 'admin'
    };
    next();
  });

  app.use('/auth', require('../routes/auth'));
  app.use('/users', require('../routes/users'));
  app.use('/teams', require('../routes/teams'));
  app.use('/players', require('../routes/players'));
  app.use('/games', require('../routes/games'));
  app.use('/reports', require('../routes/reports'));

  app.get('/', (req, res) => {
    res.status(200).json({ message: 'Sports League API is running' });
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
};

module.exports = createTestApp;
