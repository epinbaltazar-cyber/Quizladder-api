const { matchedData } = require('express-validator');
const authService = require('../services/auth.service');
const { toUserJson } = require('../utils/user-json');

async function register(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const user = await authService.register(data);
  res.status(201).json({ user: toUserJson(user) });
}

async function login(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const result = await authService.login(data);
  res.status(200).json({
    token: result.token,
    token_type: result.token_type,
    expires_in: result.expires_in,
    user: toUserJson(result.user),
  });
}

function me(req, res) {
  res.status(200).json({ user: toUserJson(req.account) });
}

module.exports = { register, login, me };
