jest.mock('../../src/security/token', () => ({
  verify: jest.fn(),
}));
jest.mock('../../src/repositories/user.repository', () => ({
  findById: jest.fn(),
}));

const token = require('../../src/security/token');
const userRepository = require('../../src/repositories/user.repository');
const currentUser = require('../../src/middlewares/current-user');

function requestWithAuthorization(authorization) {
  return {
    get: (name) => (name === 'Authorization' ? authorization : undefined),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('a missing bearer token leaves the request anonymous', async () => {
  const req = requestWithAuthorization(undefined);
  const next = jest.fn();

  await currentUser(req, {}, next);

  expect(req.user).toBeNull();
  expect(next).toHaveBeenCalledTimes(1);
});

test('X-Demo-User does not establish an identity', async () => {
  const req = requestWithAuthorization(undefined);
  req.get = (name) => (name === 'X-Demo-User' ? '2099-0001' : undefined);
  await currentUser(req, {}, jest.fn());

  expect(req.user).toBeNull();
});

test('a verified token uses the account role freshly loaded from storage', async () => {
  token.verify.mockReturnValue({ sub: '12', role: 'PLAYER' });
  userRepository.findById.mockResolvedValue({
    user_id: 12,
    school_id: '2099-0012',
    role: 'ADMIN',
  });
  const req = requestWithAuthorization('Bearer valid-token');
  const next = jest.fn();

  await currentUser(req, {}, next);

  expect(req.user).toEqual({ user_id: 12, school_id: '2099-0012', role: 'ADMIN' });
  expect(req.account).not.toHaveProperty('password_hash');
  expect(next).toHaveBeenCalledTimes(1);
});

test('a malformed or changed bearer token fails with INVALID_TOKEN', async () => {
  token.verify.mockImplementation(() => {
    const error = new Error('invalid token');
    error.name = 'JsonWebTokenError';
    throw error;
  });

  await expect(currentUser(requestWithAuthorization('Bearer changed-token'), {}, jest.fn()))
    .rejects.toMatchObject({ status: 401, code: 'INVALID_TOKEN' });
});
