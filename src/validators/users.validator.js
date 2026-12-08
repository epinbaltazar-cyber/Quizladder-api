const { body, param } = require('express-validator');

const roleRules = [
  param('id')
    .isInt({ min: 1 }).withMessage('id must be a positive whole number')
    .toInt(),
  body('role')
    .exists().withMessage('role is required')
    .bail()
    .isIn(['PLAYER', 'HOST', 'ADMIN']).withMessage('role must be PLAYER, HOST, or ADMIN'),
];

module.exports = { roleRules };
