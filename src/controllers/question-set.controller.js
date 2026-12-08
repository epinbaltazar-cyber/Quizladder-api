const { matchedData } = require('express-validator');
const questionSetService = require('../services/question-set.service');
const { envelope } = require('../utils/paginate');
const { removeCoverFile } = require('../utils/cover-file');
const { questionSetToJson } = require('../utils/question-json');

async function list(req, res, next) {
  try {
    const query = matchedData(req, { locations: ['query'] });
    const result = await questionSetService.getAllQuestionSets(req.user.user_id, query);
    res.status(200).json(envelope(
      result.rows.map(questionSetToJson),
      result.count,
      query
    ));
  } catch (err) {
    next(err);
  }
}

async function get(req, res, next) {
  try {
    const { id } = matchedData(req);
    const { include } = matchedData(req, { locations: ['query'] });
    const questionSet = await questionSetService.getQuestionSetById(id, req.user.user_id, {
      includeQuestions: include === 'questions',
    });
    res.status(200).json(questionSetToJson(questionSet));
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = matchedData(req, { locations: ['body'] });
    const questionSet = await questionSetService.createQuestionSet(data, req.user.user_id);
    res.status(201).json(questionSetToJson(questionSet));
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { id } = matchedData(req, { locations: ['params'] });
    const changes = matchedData(req, { locations: ['body'] });
    const questionSet = await questionSetService.updateQuestionSet(id, changes, req.user.user_id);
    res.status(200).json(questionSetToJson(questionSet));
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const { id } = matchedData(req);
    await questionSetService.deleteQuestionSet(id, req.user.user_id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

async function ensureMutable(req, res, next) {
  try {
    const { id } = matchedData(req, { locations: ['params'] });
    await questionSetService.assertMutable(id, req.user.user_id);
    next();
  } catch (error) {
    next(error);
  }
}

async function uploadCover(req, res, next) {
  const coverUrl = `/uploads/covers/${req.file.filename}`;
  try {
    const questionSet = await questionSetService.updateCover(
      req.params.id,
      req.user.user_id,
      coverUrl
    );
    res.status(200).json(questionSetToJson(questionSet));
  } catch (error) {
    try {
      await removeCoverFile(coverUrl);
    } catch (cleanupError) {
      return next(cleanupError);
    }
    return next(error);
  }
}

module.exports = { list, get, create, update, remove, ensureMutable, uploadCover };