'use strict';

const questionSetRepo = require('../repositories/question-set.repository');
const { sequelize } = require('../models');
const { notFound, forbidden, badRequest, conflict } = require('../errors/app-error');
const { removeCoverFile } = require('../utils/cover-file');
/**
 * Question Set Service
 */
const getAllQuestionSets = async (userId, query) => {
  return questionSetRepo.findAndCountAllByHost(userId, query);
};

const getQuestionSetById = async (setId, userId, options = {}) => {
  const set = await questionSetRepo.findById(setId, options);
  if (!set) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found');
  }
  if (set.host_id !== userId) {
    throw forbidden('You do not have access to this question set');
  }
  return set;
};

const ensureMutable = async (setId, userId, options = {}) => {
  const set = await getQuestionSetById(setId, userId, options);
  if (await questionSetRepo.isInUse(setId, options.transaction)) {
    throw conflict('QUESTION_SET_IN_USE', 'This question set is used by a game and is frozen.');
  }
  return set;
};

const assertMutable = async (setId, userId) => {
  await ensureMutable(setId, userId);
};

const createQuestionSet = async (data, userId) => {
  if (!data.title) {
    throw badRequest('INVALID_QUESTION_SET', 'A title is required.');
  }
  return questionSetRepo.create({ ...data, host_id: userId });
};

const updateQuestionSet = async (setId, data, userId) => {
  return sequelize.transaction(async (transaction) => {
    const set = await ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    return questionSetRepo.update(set, data, { transaction });
  });
};

const deleteQuestionSet = async (setId, userId) => {
  const coverUrl = await sequelize.transaction(async (transaction) => {
    const set = await ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await questionSetRepo.remove(set, { transaction });
    return set.cover_url;
  });
  if (coverUrl) await removeCoverFile(coverUrl);
};

const updateCover = async (setId, userId, coverUrl) => {
  return sequelize.transaction(async (transaction) => {
    const set = await ensureMutable(setId, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await questionSetRepo.update(set, { cover_url: coverUrl }, { transaction });
    return set;
  });
};

module.exports = {
  getAllQuestionSets,
  getQuestionSetById,
  createQuestionSet,
  updateQuestionSet,
  deleteQuestionSet,
  ensureMutable,
  assertMutable,
  updateCover,
};