jest.mock('../../src/repositories/user.repository', () => ({
  create: jest.fn(),
  findForLogin: jest.fn(),
}));
jest.mock('../../src/security/password', () => ({
  hash: jest.fn(),
  matches: jest.fn(),
}));
jest.mock('../../src/security/token', () => ({
  issue: jest.fn(),
  lifetime: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

beforeEach(() => {
  jest.clearAllMocks();
});

test('register always creates a PLAYER with a password hash', async () => {
  password.hash.mockResolvedValue('$2b$10$test-hash');
  userRepository.create.mockResolvedValue({ user_id: 1, role: 'PLAYER' });

  await authService.register({
    school_id: '2099-0001',
    full_name: 'Demo Player',
    email: 'demo@example.test',
    password: 'Strong-Pass-2026',
    role: 'ADMIN',
  });

  expect(userRepository.create).toHaveBeenCalledWith({
    school_id: '2099-0001',
    full_name: 'Demo Player',
    email: 'demo@example.test',
    password_hash: '$2b$10$test-hash',
    role: 'PLAYER',
  });
});

test('unknown school IDs and wrong passwords receive identical login errors', async () => {
  const expectedError = {
    status: 401,
    code: 'INVALID_CREDENTIALS',
    message: 'Invalid school ID or password.',
  };
  userRepository.findForLogin.mockResolvedValueOnce({
    password_hash: '$2b$10$stored-hash',
  }).mockResolvedValueOnce(null);
  password.matches.mockResolvedValue(false);

  const wrongPassword = authService.login({
    school_id: '2099-0001',
    password: 'Wrong-Pass-2026',
  });
  const unknownAccount = authService.login({
    school_id: '2099-9999',
    password: 'Wrong-Pass-2026',
  });

  await expect(wrongPassword).rejects.toMatchObject(expectedError);
  await expect(unknownAccount).rejects.toMatchObject(expectedError);
  expect(password.matches).toHaveBeenNthCalledWith(1, 'Wrong-Pass-2026', '$2b$10$stored-hash');
  expect(password.matches).toHaveBeenNthCalledWith(2, 'Wrong-Pass-2026', null);
});

test('successful login returns a bearer token with lifetime and public account data', async () => {
  const user = { user_id: 1, password_hash: '$2b$10$stored-hash', role: 'PLAYER' };
  userRepository.findForLogin.mockResolvedValue(user);
  password.matches.mockResolvedValue(true);
  token.issue.mockReturnValue('header.payload.signature');
  token.lifetime.mockReturnValue(3600);

  await expect(authService.login({
    school_id: '2099-0001',
    password: 'Strong-Pass-2026',
  })).resolves.toEqual({
    token: 'header.payload.signature',
    token_type: 'Bearer',
    expires_in: 3600,
    user,
  });
});
