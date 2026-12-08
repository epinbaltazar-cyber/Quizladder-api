'use strict';

const { Question, Choice } = require('../models');

function findAllBySet(setId) {
  return Question.findAll({
    where: { set_id: setId },
    include: [{ model: Choice, as: 'choices' }],
    order: [
      ['position', 'ASC'],
      [{ model: Choice, as: 'choices' }, 'position', 'ASC'],
    ],
  });
}

function findById(questionId, options = {}) {
  return Question.findOne({
    where: { question_id: questionId, set_id: options.setId },
    include: [{ model: Choice, as: 'choices' }],
    order: [[{ model: Choice, as: 'choices' }, 'position', 'ASC']],
    transaction: options.transaction,
  });
}

function nextPosition(setId, transaction) {
  return Question.max('position', { where: { set_id: setId }, transaction })
    .then((position) => (position || 0) + 1);
}

function create(data, options) {
  return Question.create(data, options);
}

function createChoices(questionId, choices, transaction) {
  return Choice.bulkCreate(
    choices.map((choice, index) => ({
      question_id: questionId,
      choice_text: choice.choice_text,
      is_correct: choice.is_correct,
      position: index + 1,
    })),
    { transaction }
  );
}

function removeChoices(questionId, transaction) {
  return Choice.destroy({ where: { question_id: questionId }, transaction });
}

function update(question, changes, options) {
  return question.update(changes, options);
}

function remove(question, options) {
  return question.destroy(options);
}

module.exports = {
  findAllBySet,
  findById,
  nextPosition,
  create,
  createChoices,
  removeChoices,
  update,
  remove,
};
