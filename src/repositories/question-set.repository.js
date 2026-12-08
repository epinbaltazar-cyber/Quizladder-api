const { Op } = require('sequelize');
const { QuestionSet, Question, Choice, GameSession } = require('../models');
const { toOffset } = require('../utils/paginate');

const SORT_FIELDS = {
  set_id: 'set_id',
  title: 'title',
  subject: 'subject',
  is_public: 'is_public',
  created_at: 'created_at',
};

function findAndCountAllByHost(hostId, { page = 1, limit = 10, q, sort, order } = {}) {
  const where = { host_id: hostId };
  if (q) {
    where[Op.or] = [
      { title: { [Op.iLike]: `%${q}%` } },
      { subject: { [Op.iLike]: `%${q}%` } },
    ];
  }
  const sortField = SORT_FIELDS[sort] || 'set_id';
  return QuestionSet.findAndCountAll({
    where,
    ...toOffset({ page, limit }),
    order: [[sortField, (order || 'asc').toUpperCase()]],
  });
}
function findById(id, { includeQuestions = false, transaction, lock } = {}) {
  const options = {};
  if (transaction) options.transaction = transaction;
  if (lock) options.lock = lock;
  if (includeQuestions) {
    options.include = [{
      model: Question,
      as: 'questions',
      include: [{ model: Choice, as: 'choices' }],
    }];
    options.order = [
      [{ model: Question, as: 'questions' }, 'position', 'ASC'],
      [{ model: Question, as: 'questions' }, { model: Choice, as: 'choices' }, 'position', 'ASC'],
    ];
  }
  return QuestionSet.findByPk(id, options);
}
function create(data, options) {
  return QuestionSet.create(data, options);
}
function update(questionSet, changes, options) {
  return questionSet.update(changes, options);
}
function remove(questionSet, options) {
  return questionSet.destroy(options);
}
function isInUse(setId, transaction) {
  const options = { where: { set_id: setId } };
  if (transaction) options.transaction = transaction;
  return GameSession.count(options).then((count) => count > 0);
}

module.exports = { findAndCountAllByHost, findById, create, update, remove, isInUse };