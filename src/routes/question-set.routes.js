'use strict';

const express = require('express');
const router = express.Router();
const questionSetController = require('../controllers/question-set.controller');
const currentUser = require('../middlewares/current-user');
const validate = require('../middlewares/validate');
const validator = require('../validators/question-set.validator');
const questionController = require('../controllers/question.controller');
const questionValidator = require('../validators/question.validator');
const uploadCover = require('../middlewares/upload-cover');

router.use(currentUser.requireUser('HOST', 'ADMIN'));

router.get('/', validator.listRules, validate, questionSetController.list);
router.get('/:id', validator.idParam, validator.includeRules, validate, questionSetController.get);
router.post('/', validator.createRules, validate, questionSetController.create);
router.put('/:id', validator.updateRules, validate, questionSetController.update);
router.delete('/:id', validator.idParam, validate, questionSetController.remove);
router.put(
  '/:id/cover',
  validator.idParam,
  validate,
  questionSetController.ensureMutable,
  uploadCover,
  questionSetController.uploadCover
);
router.get('/:id/questions', questionValidator.setIdParam, validate, questionController.list);
router.post('/:id/questions', questionValidator.createRules, validate, questionController.create);
router.patch(
  '/:id/questions/:questionId',
  questionValidator.updateRules,
  validate,
  questionController.update
);
router.delete(
  '/:id/questions/:questionId',
  questionValidator.deleteRules,
  validate,
  questionController.remove
);

module.exports = router;