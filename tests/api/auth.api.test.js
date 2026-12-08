jest.mock('../../src/repositories/user.repository', () => ({
  findForLogin: jest.fn(),
  findById: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
}));

const request = require('supertest');
const app = require('../../src/app');
const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');

const demoPassword = 'Aklat-Demo-2026';
let accounts;

function publicAccount(account) {
  const { password_hash, ...user } = account;
  return user;
}

beforeEach(async () => {
  jest.clearAllMocks();
  const passwordHash = await password.hash(demoPassword);
  accounts = [
    {
      user_id: 1,
      school_id: '2099-0001',
      full_name: 'Demo Player',
      email: 'player@example.test',
      role: 'PLAYER',
      password_hash: passwordHash,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    },
    {
      user_id: 2,
      school_id: '2099-0002',
      full_name: 'Demo Admin',
      email: 'admin@example.test',
      role: 'ADMIN',
      password_hash: passwordHash,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    },
  ];

  userRepository.findForLogin.mockImplementation(async (schoolId) =>
    accounts.find((account) => account.school_id === schoolId) || null
  );
  userRepository.findById.mockImplementation(async (id) => {
    const account = accounts.find((candidate) => candidate.user_id === id);
    return account ? publicAccount(account) : null;
  });
  userRepository.findAll.mockImplementation(async () => accounts.map(publicAccount));
  userRepository.create.mockImplementation(async (data) => {
    const account = {
      user_id: accounts.length + 1,
      ...data,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    };
    accounts.push(account);
    return account;
  });
  userRepository.update.mockImplementation(async (account, changes) => {
    Object.assign(account, changes);
    return account;
  });
});

test('register, login and /auth/me preserve public account shape and reject enumeration', async () => {
  const registration = await request(app).post('/api/v1/auth/register').send({
    school_id: '2099-0003',
    full_name: 'New Player',
    email: 'new@example.test',
    password: demoPassword,
    role: 'ADMIN',
  });
  expect(registration.status).toBe(201);
  expect(registration.body.user.role).toBe('PLAYER');
  expect(registration.text).not.toMatch(/password|\$2[aby]\$/i);

  const wrongPassword = await request(app).post('/api/v1/auth/login').send({
    school_id: '2099-0003',
    password: 'Incorrect-2026',
  });
  const unknownAccount = await request(app).post('/api/v1/auth/login').send({
    school_id: '2099-9999',
    password: 'Incorrect-2026',
  });
  expect(wrongPassword.status).toBe(401);
  expect(unknownAccount.status).toBe(401);
  expect(unknownAccount.body).toEqual(wrongPassword.body);

  const login = await request(app).post('/api/v1/auth/login').send({
    school_id: '2099-0003',
    password: demoPassword,
  });
  expect(login.status).toBe(200);
  expect(login.body).toMatchObject({ token_type: 'Bearer', expires_in: expect.any(Number) });
  expect(login.text).not.toMatch(/password|\$2[aby]\$/i);

  const me = await request(app).get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  expect(me.status).toBe(200);
  expect(me.body.user.school_id).toBe('2099-0003');

  const noToken = await request(app).get('/api/v1/auth/me');
  const changedToken = await request(app).get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${login.body.token.slice(0, -2)}xx`);
  const demoHeader = await request(app).get('/api/v1/auth/me')
    .set('X-Demo-User', '2099-0001');
  for (const response of [noToken, changedToken, demoHeader]) {
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBeTruthy();
  }
});

test('admin account routes enforce role checks and prevent self-demotion', async () => {
  const playerLogin = await request(app).post('/api/v1/auth/login').send({
    school_id: '2099-0001',
    password: demoPassword,
  });
  const playerToken = playerLogin.body.token;
  expect((await request(app).get('/api/v1/users')
    .set('Authorization', `Bearer ${playerToken}`)).status).toBe(403);

  const adminLogin = await request(app).post('/api/v1/auth/login').send({
    school_id: '2099-0002',
    password: demoPassword,
  });
  const adminToken = adminLogin.body.token;
  const list = await request(app).get('/api/v1/users')
    .set('Authorization', `Bearer ${adminToken}`);
  expect(list.status).toBe(200);
  expect(list.text).not.toMatch(/password|\$2[aby]\$/i);

  const promotion = await request(app).patch('/api/v1/users/1/role')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: 'HOST' });
  expect(promotion.status).toBe(200);
  expect(promotion.body.user.role).toBe('HOST');

  const selfDemotion = await request(app).patch('/api/v1/users/2/role')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ role: 'PLAYER' });
  expect(selfDemotion.status).toBe(409);
  expect(selfDemotion.body.error.code).toBe('SELF_ROLE_CHANGE');
});
