'use strict';

const questionSetRepo = require('../repositories/question-set.repository');
const { notFound, forbidden, badRequest } = require('../errors/app-error');
/**
 * Question Set Service
 */
const getAllQuestionSets = async (userId) => {
  return questionSetRepo.findAllByHost(userId);
};

const getQuestionSetById = async (setId, userId) => {
  const set = await questionSetRepo.findById(setId);
  if (!set) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found');
  }
  if (set.host_id !== userId) {
    throw forbidden('You do not have access to this question set');
  }
  return set;
};

const createQuestionSet = async (data, userId) => {
  if (!data.title) {
    throw badRequest('INVALID_QUESTION_SET', 'A title is required.');
  }
  return questionSetRepo.create({ ...data, host_id: userId });
};

const updateQuestionSet = async (setId, data, userId) => {
  const set = await getQuestionSetById(setId, userId);
  return questionSetRepo.update(set, data);
};

const deleteQuestionSet = async (setId, userId) => {
  const set = await getQuestionSetById(setId, userId);
  return questionSetRepo.remove(set);
};

module.exports = {
  getAllQuestionSets,
  getQuestionSetById,
  createQuestionSet,
  updateQuestionSet,
  deleteQuestionSet,
};