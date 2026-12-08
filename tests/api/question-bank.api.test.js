const fs = require('fs');
const path = require('path');
const { app, request, bearer } = require('../setup/helpers');
const { sequelize, QuestionSet, GameSession } = require('../../src/models');
const questionRepo = require('../../src/repositories/question.repository');
const questionSetService = require('../../src/services/question-set.service');

const prefix = `M2 ${Date.now()}`;
const setIds = [];
const sessionIds = [];
const uploadedFiles = [];
let hostToken;
let otherHostToken;

async function createSet(token = hostToken, suffix = 'set', subject = 'Science') {
  const response = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', token)
    .send({ title: `${prefix} ${suffix}`, subject });
  expect(response.status).toBe(201);
  setIds.push(response.body.id);
  return response.body;
}

async function addQuestion(setId, text, choices) {
  return request(app)
    .post(`/api/v1/question-sets/${setId}/questions`)
    .set('Authorization', hostToken)
    .send({ question_text: text, tier: 1, choices });
}

beforeAll(async () => {
  hostToken = await bearer('2099-0001');
  otherHostToken = await bearer('2099-0003');
});

afterAll(async () => {
  if (sessionIds.length) await GameSession.destroy({ where: { session_id: sessionIds } });
  if (setIds.length) await QuestionSet.destroy({ where: { set_id: setIds } });
  for (const file of uploadedFiles) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  await sequelize.close();
});

test('question-set lists paginate, search title and subject, sort safely, and return empty results as 200', async () => {
  await createSet(hostToken, 'Alpha', 'Astronomy');
  await createSet(hostToken, 'Beta', 'Biology');

  const page = await request(app)
    .get(`/api/v1/question-sets?q=${encodeURIComponent(prefix)}&page=1&limit=1&sort=title&order=asc`)
    .set('Authorization', hostToken);
  expect(page.status).toBe(200);
  expect(page.body.data).toHaveLength(1);
  expect(page.body.meta).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
  expect(page.body.data[0].title).toContain('Alpha');

  const bySubject = await request(app)
    .get('/api/v1/question-sets?q=Astronomy')
    .set('Authorization', hostToken);
  expect(bySubject.status).toBe(200);
  expect(bySubject.body.data).toHaveLength(1);

  const empty = await request(app)
    .get(`/api/v1/question-sets?q=${encodeURIComponent(`${prefix} missing`)}`)
    .set('Authorization', hostToken);
  expect(empty.status).toBe(200);
  expect(empty.body).toMatchObject({ data: [], meta: { total: 0, pages: 0 } });

  const unsafeSort = await request(app)
    .get('/api/v1/question-sets?sort=host_id')
    .set('Authorization', hostToken);
  expect(unsafeSort.status).toBe(400);
});

test('nested question and choice writes are validated, positioned by the server, and returned by eager read', async () => {
  const set = await createSet();
  const invalid = await addQuestion(set.id, 'Invalid answer set', [
    { choice_text: 'A', is_correct: false },
    { choice_text: 'B', is_correct: false },
  ]);
  expect(invalid.status).toBe(400);

  const multipleCorrect = await addQuestion(set.id, 'Multiple correct answers', [
    { choice_text: 'A', is_correct: true },
    { choice_text: 'B', is_correct: true },
  ]);
  expect(multipleCorrect.status).toBe(400);

  const first = await addQuestion(set.id, 'First question', [
    { choice_text: 'Wrong', is_correct: false, position: 99 },
    { choice_text: 'Right', is_correct: true, position: 99 },
  ]);
  expect(first.status).toBe(201);
  expect(first.body.position).toBe(1);
  expect(first.body.choices.map((choice) => choice.position)).toEqual([1, 2]);

  const second = await addQuestion(set.id, 'Second question', [
    { choice_text: 'Correct', is_correct: true },
    { choice_text: 'Wrong', is_correct: false },
  ]);
  expect(second.status).toBe(201);
  expect(second.body.position).toBe(2);

  const contents = await request(app)
    .get(`/api/v1/question-sets/${set.id}?include=questions`)
    .set('Authorization', hostToken);
  expect(contents.status).toBe(200);
  expect(contents.body.questions).toHaveLength(2);
  expect(contents.body.questions[0].choices).toHaveLength(2);

  const questions = await request(app)
    .get(`/api/v1/question-sets/${set.id}/questions`)
    .set('Authorization', hostToken);
  expect(questions.status).toBe(200);
  expect(questions.body).toHaveLength(2);

  const updated = await request(app)
    .patch(`/api/v1/question-sets/${set.id}/questions/${first.body.question_id}`)
    .set('Authorization', hostToken)
    .send({
      question_text: 'Updated question',
      choices: [
        { choice_text: 'New correct', is_correct: true },
        { choice_text: 'New wrong', is_correct: false },
      ],
    });
  expect(updated.status).toBe(200);
  expect(updated.body.question_text).toBe('Updated question');
  expect(updated.body.choices[0].choice_text).toBe('New correct');

  const deleted = await request(app)
    .delete(`/api/v1/question-sets/${set.id}/questions/${second.body.question_id}`)
    .set('Authorization', hostToken);
  expect(deleted.status).toBe(204);
});

test('a failed choice insert rolls back its question', async () => {
  const set = await createSet();
  const createChoices = jest.spyOn(questionRepo, 'createChoices')
    .mockRejectedValue(new Error('forced choice insert failure'));
  const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const failed = await addQuestion(set.id, 'Must roll back', [
      { choice_text: 'Correct', is_correct: true },
      { choice_text: 'Wrong', is_correct: false },
    ]);
    expect(failed.status).toBe(500);

    const contents = await request(app)
      .get(`/api/v1/question-sets/${set.id}?include=questions`)
      .set('Authorization', hostToken);
    expect(contents.status).toBe(200);
    expect(contents.body.questions).toEqual([]);
  } finally {
    createChoices.mockRestore();
    logError.mockRestore();
  }
});

test('only the owner can access nested content and used sets reject every change', async () => {
  const set = await createSet();
  const denied = await request(app)
    .post(`/api/v1/question-sets/${set.id}/questions`)
    .set('Authorization', otherHostToken)
    .send({
      question_text: 'Other host question',
      choices: [{ choice_text: 'Correct', is_correct: true }],
    });
  expect(denied.status).toBe(403);
  const deniedRead = await request(app)
    .get(`/api/v1/question-sets/${set.id}?include=questions`)
    .set('Authorization', otherHostToken);
  expect(deniedRead.status).toBe(403);

  const question = await addQuestion(set.id, 'Question before freeze', [
    { choice_text: 'Correct', is_correct: true },
    { choice_text: 'Wrong', is_correct: false },
  ]);
  expect(question.status).toBe(201);

  const session = await GameSession.create({
    set_id: set.id,
    host_id: set.host_id,
    join_pin: `${Math.floor(Math.random() * 1000000)}`.padStart(6, '0'),
  });
  sessionIds.push(session.session_id);

  const editSet = await request(app)
    .put(`/api/v1/question-sets/${set.id}`)
    .set('Authorization', hostToken)
    .send({ title: `${prefix} changed` });
  expect(editSet.status).toBe(409);

  const addContent = await addQuestion(set.id, 'Frozen question', [
    { choice_text: 'Correct', is_correct: true },
  ]);
  expect(addContent.status).toBe(409);

  const editContent = await request(app)
    .patch(`/api/v1/question-sets/${set.id}/questions/${question.body.question_id}`)
    .set('Authorization', hostToken)
    .send({ question_text: 'Cannot edit frozen question' });
  expect(editContent.status).toBe(409);

  const cover = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'cover.png');
  const uploadCover = await request(app)
    .put(`/api/v1/question-sets/${set.id}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', cover);
  expect(uploadCover.status).toBe(409);

  const removeQuestion = await request(app)
    .delete(`/api/v1/question-sets/${set.id}/questions/${question.body.question_id}`)
    .set('Authorization', hostToken);
  expect(removeQuestion.status).toBe(409);

  const removeSet = await request(app)
    .delete(`/api/v1/question-sets/${set.id}`)
    .set('Authorization', hostToken);
  expect(removeSet.status).toBe(409);
});

test('cover upload serves a server-named image and rejects non-images and oversized files', async () => {
  const set = await createSet();
  const fixture = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'cover.png');
  const uploaded = await request(app)
    .put(`/api/v1/question-sets/${set.id}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', fixture);
  expect(uploaded.status).toBe(200);
  expect(uploaded.body.cover_url).toMatch(/^\/uploads\/covers\/set-\d+-[0-9a-f-]+\.png$/i);
  const storedPath = path.join(
    __dirname,
    '..',
    '..',
    'uploads',
    'covers',
    path.basename(uploaded.body.cover_url)
  );
  uploadedFiles.push(storedPath);

  const coversDirectory = path.dirname(storedPath);
  const beforeFailedUpload = await fs.promises.readdir(coversDirectory);
  const updateCover = jest.spyOn(questionSetService, 'updateCover')
    .mockRejectedValue(new Error('forced cover persistence failure'));
  const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const failedPersistence = await request(app)
      .put(`/api/v1/question-sets/${set.id}/cover`)
      .set('Authorization', hostToken)
      .attach('cover', fixture);
    expect(failedPersistence.status).toBe(500);
    expect(await fs.promises.readdir(coversDirectory)).toEqual(beforeFailedUpload);
  } finally {
    updateCover.mockRestore();
    logError.mockRestore();
  }

  const served = await request(app).get(uploaded.body.cover_url);
  expect(served.status).toBe(200);
  expect(served.headers['content-type']).toMatch(/^image\/png/);

  const fakeImage = await request(app)
    .put(`/api/v1/question-sets/${set.id}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', Buffer.from('not a PNG'), { filename: 'cover.png', contentType: 'image/png' });
  expect(fakeImage.status).toBe(400);

  const wrongMime = await request(app)
    .put(`/api/v1/question-sets/${set.id}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', path.join(__dirname, '..', '..', 'postman', 'fixtures', 'not-a-picture.txt'));
  expect(wrongMime.status).toBe(400);

  const tooLarge = await request(app)
    .put(`/api/v1/question-sets/${set.id}/cover`)
    .set('Authorization', hostToken)
    .attach('cover', Buffer.alloc(1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' });
  expect(tooLarge.status).toBe(413);
});
