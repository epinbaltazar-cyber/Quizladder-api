const { body } = require('express-validator');

const schoolId = () => body('school_id')
  .exists().withMessage('school_id is required')
  .bail()
  .isString().withMessage('school_id must be text')
  .bail()
  .trim()
  .matches(/^\d{4}-\d{4}$/).withMessage('school_id must use the format 2099-0001');

const registerRules = [
  schoolId(),
  body('full_name')
    .exists().withMessage('full_name is required')
    .bail()
    .isString().withMessage('full_name must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('full_name must be 2 to 100 characters long'),
  body('email')
    .exists().withMessage('email is required')
    .bail()
    .isString().withMessage('email must be text')
    .bail()
    .trim()
    .isEmail().withMessage('email must be a valid email address')
    .normalizeEmail(),
  body('password')
    .exists().withMessage('password is required')
    .bail()
    .isString().withMessage('password must be text')
    .bail()
    .isLength({ min: 8, max: 72 }).withMessage('password must be 8 to 72 characters long')
    .bail()
    .custom((password) => {
      if (Buffer.byteLength(password, 'utf8') > 72) {
        throw new Error('password must be at most 72 bytes long');
      }
      if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        throw new Error('password must include a letter and a number');
      }
      return true;
    }),
];

const loginRules = [
  body('school_id')
    .exists().withMessage('school_id is required')
    .bail()
    .isString().withMessage('school_id must be text')
    .bail()
    .trim(),
  body('password')
    .exists().withMessage('password is required')
    .bail()
    .isString().withMessage('password must be text'),
];

module.exports = { registerRules, loginRules };
