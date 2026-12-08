jest.mock('../../src/repositories/user.repository', () => ({
  findById: jest.fn(),
  update: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const usersService = require('../../src/services/users.service');

beforeEach(() => {
  jest.clearAllMocks();
});

test('an admin cannot change their own role', async () => {
  await expect(usersService.updateRole(4, 'PLAYER', 4)).rejects.toMatchObject({
    status: 409,
    code: 'SELF_ROLE_CHANGE',
  });
  expect(userRepository.findById).not.toHaveBeenCalled();
});

test('role changes report a missing account and update an existing account', async () => {
  userRepository.findById.mockResolvedValueOnce(null);
  await expect(usersService.updateRole(7, 'HOST', 4)).rejects.toMatchObject({
    status: 404,
    code: 'USER_NOT_FOUND',
  });

  const account = { user_id: 7, role: 'PLAYER' };
  userRepository.findById.mockResolvedValueOnce(account);
  userRepository.update.mockResolvedValue({ ...account, role: 'HOST' });
  await expect(usersService.updateRole(7, 'HOST', 4)).resolves.toEqual({
    user_id: 7,
    role: 'HOST',
  });
  expect(userRepository.update).toHaveBeenCalledWith(account, { role: 'HOST' });
});
