const userRepository = require('../repositories/user.repository');
const { conflict, notFound } = require('../errors/app-error');

async function listUsers() {
  return userRepository.findAll();
}

async function updateRole(userId, role, requesterId) {
  if (Number(userId) === Number(requesterId)) {
    throw conflict('SELF_ROLE_CHANGE', 'You cannot change your own role.');
  }

  const user = await userRepository.findById(userId);
  if (!user) throw notFound('USER_NOT_FOUND', 'User not found.');
  return userRepository.update(user, { role });
}

module.exports = { listUsers, updateRole };
