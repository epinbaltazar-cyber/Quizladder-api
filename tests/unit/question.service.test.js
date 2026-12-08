jest.mock('../../src/models', () => ({
  sequelize: { transaction: jest.fn() },
}));
jest.mock('../../src/services/question-set.service', () => ({
  getQuestionSetById: jest.fn(),
  ensureMutable: jest.fn(),
}));
jest.mock('../../src/repositories/question.repository', () => ({
  findAllBySet: jest.fn(),
  nextPosition: jest.fn(),
  create: jest.fn(),
  createChoices: jest.fn(),
  findById: jest.fn(),
}));

const { sequelize } = require('../../src/models');
const questionRepo = require('../../src/repositories/question.repository');
const questionService = require('../../src/services/question.service');

test('multiple correct choices are rejected before starting a transaction or writing', async () => {
  await expect(questionService.createQuestion(1, 2, {
    question_text: 'Invalid question',
    choices: [
      { choice_text: 'A', is_correct: true },
      { choice_text: 'B', is_correct: true },
    ],
  })).rejects.toMatchObject({
    status: 400,
    code: 'INVALID_CHOICES',
  });

  expect(sequelize.transaction).not.toHaveBeenCalled();
  expect(questionRepo.create).not.toHaveBeenCalled();
  expect(questionRepo.createChoices).not.toHaveBeenCalled();
});
