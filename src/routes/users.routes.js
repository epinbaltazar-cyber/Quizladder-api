const { Router } = require('express');
const controller = require('../controllers/users.controller');
const currentUser = require('../middlewares/current-user');
const validate = require('../middlewares/validate');
const validator = require('../validators/users.validator');

const router = Router();

router.get('/', currentUser.requireUser('ADMIN'), controller.list);
router.patch('/:id/role', currentUser.requireUser('ADMIN'), validator.roleRules, validate, controller.updateRole);

module.exports = router;
