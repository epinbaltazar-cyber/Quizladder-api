jest.mock('../../src/services/users.service', () => ({
  listUsers: jest.fn(),
  updateRole: jest.fn(),
}));

const express = require('express');
const request = require('supertest');
const usersService = require('../../src/services/users.service');
const errorHandler = require('../../src/middlewares/error-handler');
const usersRoutes = require('../../src/routes/users.routes');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const role = req.get('X-Test-Role');
    req.user = role ? { user_id: 2, role } : null;
    next();
  });
  app.use('/users', usersRoutes);
  app.use(errorHandler);
  return app;
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('account listing requires an ADMIN role', async () => {
  const app = createApp();

  const anonymous = await request(app).get('/users');
  expect(anonymous.status).toBe(401);
  expect(anonymous.body.error.code).toBe('AUTH_REQUIRED');

  const player = await request(app).get('/users').set('X-Test-Role', 'PLAYER');
  expect(player.status).toBe(403);
  expect(usersService.listUsers).not.toHaveBeenCalled();
});

test('admin account responses never include password hashes', async () => {
  usersService.listUsers.mockResolvedValue([{
    user_id: 1,
    school_id: '2099-0001',
    full_name: 'Demo Host',
    email: 'host@example.test',
    role: 'HOST',
    password_hash: '$2b$10$private-hash',
  }]);

  const response = await request(createApp()).get('/users').set('X-Test-Role', 'ADMIN');

  expect(response.status).toBe(200);
  expect(response.body.users[0]).not.toHaveProperty('password_hash');
});

test('role authorization runs before role validation', async () => {
  const response = await request(createApp())
    .patch('/users/3/role')
    .set('X-Test-Role', 'PLAYER')
    .send({ role: 'INVALID' });

  expect(response.status).toBe(403);
  expect(usersService.updateRole).not.toHaveBeenCalled();
});
