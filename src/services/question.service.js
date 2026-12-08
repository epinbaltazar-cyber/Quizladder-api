'use strict';

const { sequelize } = require('../models');
const questionSetService = require('./question-set.service');
const questionRepo = require('../repositories/question.repository');
const { badRequest, notFound } = require('../errors/app-error');

function validateChoices(choices) {
  if (!Array.isArray(choices) || choices.length < 1
      || choices.filter((choice) => choice.is_correct === true).length !== 1) {
    throw badRequest('INVALID_CHOICES', 'A question must have exactly one correct choice.');
  }
}

async function listQuestions(setId, userId) {
  await questionSetService.getQuestionSetById(setId, userId);
  return questionRepo.findAllBySet(setId);
}

async function createQuestion(setId, userId, data) {
  validateChoices(data.choices);
  return sequelize.transaction(async (transaction) => {
    await questionSetService.ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const position = await questionRepo.nextPosition(setId, transaction);
    const question = await questionRepo.create({
      set_id: setId,
      question_text: data.question_text,
      tier: data.tier || 1,
      position,
    }, { transaction });
    await questionRepo.createChoices(question.question_id, data.choices, transaction);
    return questionRepo.findById(question.question_id, { setId, transaction });
  });
}

async function updateQuestion(setId, questionId, userId, changes) {
  if (changes.choices) validateChoices(changes.choices);
  return sequelize.transaction(async (transaction) => {
    await questionSetService.ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const question = await questionRepo.findById(questionId, { setId, transaction });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question not found');

    const { choices, ...questionChanges } = changes;
    if (Object.keys(questionChanges).length) {
      await questionRepo.update(question, questionChanges, { transaction });
    }
    if (choices) {
      await questionRepo.removeChoices(questionId, transaction);
      await questionRepo.createChoices(questionId, choices, transaction);
    }
    return questionRepo.findById(questionId, { setId, transaction });
  });
}

async function deleteQuestion(setId, questionId, userId) {
  return sequelize.transaction(async (transaction) => {
    await questionSetService.ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const question = await questionRepo.findById(questionId, { setId, transaction });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question not found');
    await questionRepo.remove(question, { transaction });
  });
}

module.exports = { listQuestions, createQuestion, updateQuestion, deleteQuestion };
