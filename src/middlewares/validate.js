const { validationResult } = require('express-validator');
const { badRequest } = require('../errors/app-error');

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map(({ path, param, msg }) => ({
    field: path || param,
    message: msg,
  }));
  return next(badRequest('VALIDATION_FAILED', 'The request contains invalid fields.', details));
}

module.exports = validate;
