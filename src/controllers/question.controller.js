'use strict';

const { matchedData } = require('express-validator');
const questionService = require('../services/question.service');
const { questionToJson } = require('../utils/question-json');

async function list(req, res, next) {
  try {
    const { id } = matchedData(req, { locations: ['params'] });
    const questions = await questionService.listQuestions(id, req.user.user_id);
    res.status(200).json(questions.map(questionToJson));
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const { id } = matchedData(req, { locations: ['params'] });
    const data = matchedData(req, { locations: ['body'] });
    const question = await questionService.createQuestion(id, req.user.user_id, data);
    res.status(201).json(questionToJson(question));
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const { id, questionId } = matchedData(req, { locations: ['params'] });
    const changes = matchedData(req, { locations: ['body'] });
    const question = await questionService.updateQuestion(
      id,
      questionId,
      req.user.user_id,
      changes
    );
    res.status(200).json(questionToJson(question));
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    const { id, questionId } = matchedData(req, { locations: ['params'] });
    await questionService.deleteQuestion(id, questionId, req.user.user_id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

module.exports = { list, create, update, remove };
