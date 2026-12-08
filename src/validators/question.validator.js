'use strict';

const { body, param } = require('express-validator');

const setIdParam = param('id')
  .isInt({ min: 1 }).withMessage('id must be a positive whole number')
  .toInt();
const questionIdParam = param('questionId')
  .isInt({ min: 1 }).withMessage('questionId must be a positive whole number')
  .toInt();

const questionText = (optional = false) => {
  let rule = body('question_text');
  if (optional) rule = rule.optional();
  return rule
    .isString().withMessage('question_text must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 2000 }).withMessage('question_text must be 1 to 2000 characters long');
};

const tier = () => body('tier')
  .optional()
  .isInt({ min: 1 }).withMessage('tier must be a positive whole number')
  .toInt();

const choicesRule = (optional = false) => {
  let rule = body('choices');
  if (optional) rule = rule.optional();
  return rule
    .isArray({ min: 1 }).withMessage('choices must contain at least one choice')
    .bail()
    .custom((choices) => {
      if (!choices.every((choice) =>
        choice
        && typeof choice.choice_text === 'string'
        && choice.choice_text.trim().length > 0
        && choice.choice_text.trim().length <= 500
        && typeof choice.is_correct === 'boolean'
      )) {
        throw new Error('each choice needs text and a boolean is_correct value');
      }
      if (choices.filter((choice) => choice.is_correct).length !== 1) {
        throw new Error('exactly one choice must be correct');
      }
      return true;
    });
};

const createRules = [
  setIdParam,
  questionText(),
  tier(),
  choicesRule(),
];

const updateRules = [
  setIdParam,
  questionIdParam,
  questionText(true),
  tier(),
  choicesRule(true),
  body().custom((value) => {
    if (!Object.keys(value || {}).some((key) => ['question_text', 'tier', 'choices'].includes(key))) {
      throw new Error('send at least one of: question_text, tier, choices');
    }
    return true;
  }),
];

const deleteRules = [setIdParam, questionIdParam];

module.exports = { setIdParam, questionIdParam, createRules, updateRules, deleteRules };
