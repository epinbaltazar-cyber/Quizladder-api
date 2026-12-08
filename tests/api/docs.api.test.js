const request = require('supertest');
const app = require('../../src/app');

const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);
const API_OPERATIONS = [
  'GET /health',
  'GET /game-info',
  'GET /results',
  'POST /auth/register',
  'POST /auth/login',
  'GET /auth/me',
  'GET /users',
  'PATCH /users/{id}/role',
  'GET /question-sets',
  'POST /question-sets',
  'GET /question-sets/{id}',
  'PUT /question-sets/{id}',
  'DELETE /question-sets/{id}',
  'PUT /question-sets/{id}/cover',
  'GET /question-sets/{id}/questions',
  'POST /question-sets/{id}/questions',
  'PATCH /question-sets/{id}/questions/{questionId}',
  'DELETE /question-sets/{id}/questions/{questionId}',
  'GET /sessions',
  'POST /sessions',
  'GET /sessions/{code}',
  'PATCH /sessions/{code}',
  'POST /sessions/{code}/join',
  'POST /sessions/{code}/start',
  'POST /sessions/{code}/roll',
  'GET /sessions/{code}/question',
  'POST /sessions/{code}/answers',
  'POST /sessions/{code}/events/answer',
  'POST /sessions/{code}/events/punishment',
  'GET /sessions/{code}/leaderboard',
  'POST /sessions/{code}/close',
];

function resolveReference(spec, reference) {
  return reference
    .slice(2)
    .split('/')
    .reduce((value, part) => value && value[part.replace(/~1/g, '/').replace(/~0/g, '~')], spec);
}

function responseObject(spec, response) {
  return response.$ref ? resolveReference(spec, response.$ref) : response;
}

test('Swagger UI is public even when the request includes an invalid bearer token', async () => {
  const response = await request(app)
    .get('/api/v1/docs/')
    .set('Authorization', 'Bearer invalid-token');

  expect(response.status).toBe(200);
  expect(response.headers['content-type']).toMatch(/text\/html/);
  expect(response.text).toContain('<title>Quizladder API docs</title>');
  expect(response.text).toContain('swagger-ui-bundle.js');
});

test('the OpenAPI JSON is public and defines reusable auth schemes and schemas', async () => {
  const response = await request(app)
    .get('/api/v1/openapi.json')
    .set('Authorization', 'Bearer invalid-token');

  expect(response.status).toBe(200);
  expect(response.body.openapi).toMatch(/^3\./);
  expect(response.body.components.securitySchemes).toEqual(expect.objectContaining({
    bearerAuth: expect.objectContaining({ scheme: 'bearer' }),
    hubKey: expect.objectContaining({ name: 'X-Hub-Key', in: 'header' }),
  }));
  expect(Object.keys(response.body.components.schemas).length).toBeGreaterThanOrEqual(15);
  expect(response.body.paths['/auth/me'].get.security).toContainEqual({ bearerAuth: [] });
  expect(response.body.paths['/results'].get.security).toContainEqual({ hubKey: [] });
});

test('protected API routes still require authentication', async () => {
  const response = await request(app).get('/api/v1/sessions');

  expect(response.status).toBe(401);
  expect(response.body.error.code).toBe('AUTH_REQUIRED');
});

test('every documented operation has a summary and documented responses', async () => {
  const response = await request(app).get('/api/v1/openapi.json');
  const spec = response.body;
  const operations = Object.entries(spec.paths).flatMap(([path, pathItem]) => (
    Object.entries(pathItem)
      .filter(([method]) => METHODS.has(method))
      .map(([method, operation]) => ({ path, method, operation }))
  ));

  expect(operations.length).toBeGreaterThanOrEqual(15);
  expect(operations.map(({ path, method }) => `${method.toUpperCase()} ${path}`).sort())
    .toEqual(API_OPERATIONS.slice().sort());
  expect(JSON.stringify(spec)).not.toContain('CHANGE_ME');

  operations.forEach(({ path, method, operation }) => {
    expect(operation.summary).toEqual(expect.any(String));
    expect(operation.tags?.length).toBeGreaterThan(0);
    expect(operation.responses).toBeDefined();
    expect(Object.keys(operation.responses).length).toBeGreaterThan(0);

    Object.entries(operation.responses).forEach(([status, responseEntry]) => {
      const documentedResponse = responseObject(spec, responseEntry);
      expect(documentedResponse.description).toEqual(expect.any(String));
      if (status !== '204') {
        const media = documentedResponse.content?.['application/json'];
        expect(media).toBeDefined();
        if (/^2/.test(status)) expect(media.schema).toBeDefined();
        if (/^4/.test(status)) expect(media.schema || media.examples).toBeDefined();
      }
    });

    if (operation.requestBody) {
      const content = operation.requestBody.content;
      expect(content).toBeDefined();
      expect(
        content['application/json']?.example
          || content['multipart/form-data']?.schema?.properties?.cover?.format === 'binary'
      ).toBeTruthy();
    }

    const pathParameters = (path.match(/\{([^}]+)\}/g) || []).map((value) => value.slice(1, -1));
    const declaredParameters = [
      ...(spec.paths[path].parameters || []),
      ...(operation.parameters || []),
    ];
    if (pathParameters.length > 0 || operation.requestBody) {
      expect(operation.responses['400']).toBeDefined();
    }
    pathParameters.forEach((name) => {
      expect(declaredParameters).toContainEqual(expect.objectContaining({
        name,
        in: 'path',
        required: true,
      }));
    });
  });
});
