const { Router } = require('express');
const controller = require('../controllers/auth.controller');
const currentUser = require('../middlewares/current-user');
const validate = require('../middlewares/validate');
const validator = require('../validators/auth.validator');

const router = Router();

router.post('/register', validator.registerRules, validate, controller.register);
router.post('/login', validator.loginRules, validate, controller.login);
router.get('/me', currentUser.requireUser(), controller.me);

module.exports = router;
