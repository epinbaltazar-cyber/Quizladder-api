const express = require('express');
const request = require('supertest');
const { matchedData } = require('express-validator');
const errorHandler = require('../../src/middlewares/error-handler');
const validate = require('../../src/middlewares/validate');
const { registerRules } = require('../../src/validators/auth.validator');

function createValidatorApp() {
  const app = express();
  app.use(express.json());
  app.post('/register', registerRules, validate, (req, res) => {
    res.status(200).json(matchedData(req, { locations: ['body'] }));
  });
  app.use(errorHandler);
  return app;
}

test('registration ignores role input and trims and normalizes allowed fields', async () => {
  const response = await request(createValidatorApp()).post('/register').send({
    school_id: ' 2099-0001 ',
    full_name: ' Demo Player ',
    email: 'DEMO@EXAMPLE.TEST',
    password: 'Strong-Pass-2026',
    role: 'ADMIN',
  });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    school_id: '2099-0001',
    full_name: 'Demo Player',
    email: 'demo@example.test',
    password: 'Strong-Pass-2026',
  });
});

test('registration rejects passwords missing the required letter or number', async () => {
  const response = await request(createValidatorApp()).post('/register').send({
    school_id: '2099-0001',
    full_name: 'Weak Password',
    email: 'weak@example.test',
    password: 'onlyletters',
  });

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_FAILED');
});
