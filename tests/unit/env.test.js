jest.mock('dotenv', () => ({ config: jest.fn() }));

const ENV_KEYS = [
  'NODE_ENV',
  'DATABASE_URL',
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
  'DB_SSL',
  'HUB_API_KEY',
  'JWT_SECRET',
  'CORS_ORIGINS',
];
const originalEnv = {};

beforeEach(() => {
  ENV_KEYS.forEach((key) => {
    originalEnv[key] = process.env[key];
    delete process.env[key];
  });
  jest.resetModules();
});

afterEach(() => {
  ENV_KEYS.forEach((key) => {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  });
});

test('production accepts DATABASE_URL without discrete database settings and parses SSL and CORS', () => {
  Object.assign(process.env, {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://user:pass@db.example.test/quizladder',
    DB_SSL: 'true',
    HUB_API_KEY: 'hub-test-key',
    JWT_SECRET: 'jwt-test-secret',
    CORS_ORIGINS: ' https://quiz.example.test,https://admin.example.test ',
  });

  const env = require('../../src/config/env');

  expect(env.db.url).toBe('postgres://user:pass@db.example.test/quizladder');
  expect(env.db.ssl).toBe(true);
  expect(env.corsOrigins).toEqual(['https://quiz.example.test', 'https://admin.example.test']);
});

test('test mode ignores DATABASE_URL and uses the isolated database name', () => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://production/db',
    DB_HOST: '127.0.0.1',
    DB_PORT: '5432',
    DB_NAME: 'quizladder_api',
    DB_USER: 'postgres',
    DB_PASSWORD: 'test-only-password',
    HUB_API_KEY: 'hub-test-key',
    JWT_SECRET: 'jwt-test-secret',
  });

  const env = require('../../src/config/env');

  expect(env.db.url).toBeNull();
  expect(env.db.name).toBe('quizladder_api_test');
});

test('test mode refuses a DATABASE_URL without DB_NAME rather than falling back to it', () => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgres://production/db',
    DB_HOST: '127.0.0.1',
    DB_PORT: '5432',
    DB_USER: 'postgres',
    DB_PASSWORD: 'test-only-password',
    HUB_API_KEY: 'hub-test-key',
    JWT_SECRET: 'jwt-test-secret',
  });

  expect(() => require('../../src/config/env')).toThrow('DB_NAME');
});
