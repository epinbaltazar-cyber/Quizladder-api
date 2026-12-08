const { matchedData } = require('express-validator');
const usersService = require('../services/users.service');
const { toUserJson } = require('../utils/user-json');

async function list(req, res) {
  const users = await usersService.listUsers();
  res.status(200).json({ users: users.map(toUserJson) });
}

async function updateRole(req, res) {
  const { id, role } = matchedData(req);
  const user = await usersService.updateRole(id, role, req.user.user_id);
  res.status(200).json({ user: toUserJson(user) });
}

module.exports = { list, updateRole };
