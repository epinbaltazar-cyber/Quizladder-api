'use strict';

const { body, param, query } = require('express-validator');

const codeParam = param('code')
  .matches(/^\d{6}$/).withMessage('code must be a six-digit session code');

const createRules = [
  body('set_id').isInt({ min: 1 }).withMessage('set_id must be a positive whole number').toInt(),
  body('max_players').optional().isInt({ min: 2, max: 4 })
    .withMessage('max_players must be between 2 and 4').toInt(),
];

const joinRules = [
  codeParam,
  body('nickname').isString().withMessage('nickname must be text')
    .bail().trim().isLength({ min: 1, max: 24 })
    .withMessage('nickname must be 1 to 24 characters long'),
];

const answerRules = [
  codeParam,
  body('question_id').isInt({ min: 1 }).withMessage('question_id must be a positive whole number').toInt(),
  body('choice_id').isInt({ min: 1 }).withMessage('choice_id must be a positive whole number').toInt(),
];

const punishmentRules = [
  codeParam,
  body('target_player_id').isInt({ min: 1 })
    .withMessage('target_player_id must be a positive whole number').toInt(),
  body('deduction').isInt({ min: 1, max: 6 })
    .withMessage('deduction must be a whole number from 1 to 6').toInt(),
];

const positionRules = [
  codeParam,
  body('current_position').isInt({ min: 1 })
    .withMessage('current_position must be a positive whole number').toInt(),
];

const leaderboardRules = [
  codeParam,
  query('limit').optional().isInt({ min: 1, max: 50 })
    .withMessage('limit must be between 1 and 50').toInt(),
];

module.exports = {
  codeParam,
  createRules,
  joinRules,
  answerRules,
  punishmentRules,
  positionRules,
  leaderboardRules,
};
