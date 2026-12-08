'use strict';

const express = require('express');
const router = express.Router();
const currentUser = require('../middlewares/current-user');
const validate = require('../middlewares/validate');
const sessionController = require('../controllers/session.controller');
const validator = require('../validators/session.validator');

router.use(currentUser.requireUser());

router.get('/', (req, res) => {
  res.status(200).json({ message: 'Session routes endpoint active' });
});

router.post(
  '/',
  currentUser.requireUser('HOST', 'ADMIN'),
  validator.createRules,
  validate,
  sessionController.create
);
router.post(
  '/:code/join',
  currentUser.requireUser('PLAYER'),
  validator.joinRules,
  validate,
  sessionController.join
);
router.post('/:code/start', validator.codeParam, validate, sessionController.start);
router.get('/:code/question', validator.codeParam, validate, sessionController.question);
router.get('/:code/leaderboard', validator.leaderboardRules, validate, sessionController.leaderboard);
router.get('/:code', validator.codeParam, validate, sessionController.get);
router.post('/:code/roll', validator.codeParam, validate, sessionController.roll);
router.post('/:code/answers', validator.answerRules, validate, sessionController.answer);
router.post('/:code/events/answer', validator.answerRules, validate, sessionController.answer);
router.post(
  '/:code/events/punishment',
  validator.punishmentRules,
  validate,
  sessionController.punish
);
router.patch('/:code', validator.positionRules, validate, sessionController.update);
router.post('/:code/close', validator.codeParam, validate, sessionController.close);

module.exports = router;
