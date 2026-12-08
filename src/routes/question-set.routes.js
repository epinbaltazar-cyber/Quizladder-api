'use strict';

const express = require('express');
const router = express.Router();
const questionSetController = require('../controllers/question-set.controller');
const currentUser = require('../middlewares/current-user');
const validate = require('../middlewares/validate');
const validator = require('../validators/question-set.validator');

router.use(currentUser.requireUser('HOST', 'ADMIN'));

router.get('/', questionSetController.list);
router.get('/:id', validator.idParam, validate, questionSetController.get);
router.post('/', validator.createRules, validate, questionSetController.create);
router.put('/:id', validator.updateRules, validate, questionSetController.update);
router.delete('/:id', validator.idParam, validate, questionSetController.remove);

module.exports = router;