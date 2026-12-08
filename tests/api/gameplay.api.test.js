jest.mock('../../src/utils/game-random', () => ({
  rollDie: jest.fn(() => 1),
  chooseEvent: jest.fn(() => 'QUESTION'),
}));

const { app, request, bearer } = require('../setup/helpers');
const { Op } = require('sequelize');
const { hubApiKey } = require('../../src/config/env');
const {
  sequelize,
  GameSession,
  Player,
  Answer,
  User,
  QuestionSet,
  Question,
  Choice,
} = require('../../src/models');
const gameRandom = require('../../src/utils/game-random');

const sessionCodes = [];
let hostToken;
let playerOneToken;
let playerTwoToken;
let extraPlayerToken;
let adminToken;
let questionSetId;
const temporaryPlayerIds = [];

async function createSession(maxPlayers = 4) {
  const response = await request(app)
    .post('/api/v1/sessions')
    .set('Authorization', hostToken)
    .send({ set_id: questionSetId, max_players: maxPlayers });
  expect(response.status).toBe(201);
  expect(response.body.code).toMatch(/^\d{6}$/);
  sessionCodes.push(response.body.code);
  return response.body.code;
}

async function createRunningGame(maxPlayers = 4) {
  const code = await createSession(maxPlayers);
  const first = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerOneToken)
    .send({ nickname: `M3 One ${sessionCodes.length}` });
  const second = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerTwoToken)
    .send({ nickname: `M3 Two ${sessionCodes.length}` });
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  const started = await request(app)
    .post(`/api/v1/sessions/${code}/start`)
    .set('Authorization', hostToken);
  expect(started.status).toBe(200);
  return {
    code,
    first: first.body,
    second: second.body,
    started: started.body,
  };
}

async function forceEvent(game, eventType, position = 9) {
  await Player.update(
    { position },
    { where: { player_id: game.first.player_id } }
  );
  await GameSession.update({
    current_player_id: game.first.player_id,
    turn_started_at: new Date(),
    question_started_at: new Date(),
    pending_event_type: null,
    pending_event_tile: null,
  }, { where: { join_pin: game.code } });

  const roll = jest.spyOn(gameRandom, 'rollDie').mockReturnValue(1);
  const event = jest.spyOn(gameRandom, 'chooseEvent').mockReturnValue(eventType);
  try {
    const response = await request(app)
      .post(`/api/v1/sessions/${game.code}/roll`)
      .set('Authorization', playerOneToken);
    return response;
  } finally {
    roll.mockRestore();
    event.mockRestore();
  }
}

beforeAll(async () => {
  hostToken = await bearer('2099-0001');
  playerOneToken = await bearer('2099-0002');
  adminToken = await bearer('2099-0004');
  const registration = await request(app)
    .post('/api/v1/auth/register')
    .send({
      school_id: '2099-9010',
      full_name: 'Gameplay Test Player',
      email: 'gameplay.test.player@example.test',
      password: 'Strong-Pass-2026',
    });
  if (registration.status !== 201) throw new Error('Unable to register the second gameplay test player.');
  temporaryPlayerIds.push(registration.body.user.user_id);
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: '2099-9010', password: 'Strong-Pass-2026' });
  if (login.status !== 200) throw new Error('Unable to log in the second gameplay test player.');
  playerTwoToken = `Bearer ${login.body.token}`;
  const extraRegistration = await request(app)
    .post('/api/v1/auth/register')
    .send({
      school_id: '2099-9011',
      full_name: 'Gameplay Capacity Test Player',
      email: 'gameplay.capacity.player@example.test',
      password: 'Strong-Pass-2026',
    });
  if (extraRegistration.status !== 201) throw new Error('Unable to register the capacity gameplay test player.');
  temporaryPlayerIds.push(extraRegistration.body.user.user_id);
  const extraLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: '2099-9011', password: 'Strong-Pass-2026' });
  if (extraLogin.status !== 200) throw new Error('Unable to log in the capacity gameplay test player.');
  extraPlayerToken = `Bearer ${extraLogin.body.token}`;
  const questionSet = await QuestionSet.findOne({ where: { title: 'Automatic check demo set' } });
  if (!questionSet) throw new Error('The gameplay tests require the seeded demo question set.');
  questionSetId = questionSet.set_id;
});

afterAll(async () => {
  if (sessionCodes.length) await GameSession.destroy({ where: { join_pin: sessionCodes } });
  if (temporaryPlayerIds.length) await User.destroy({ where: { user_id: temporaryPlayerIds } });
  await sequelize.close();
});

test('the served OpenAPI document includes the gameplay endpoints', async () => {
  const response = await request(app).get('/api/v1/openapi.json');
  expect(response.status).toBe(200);
  expect(response.body.paths['/sessions'].get).toBeDefined();
  expect(response.body.paths['/sessions/{code}/events/punishment'].post).toBeDefined();
});

test('host creates a lobby, players join with server-assigned colors, and host starts after two seats', async () => {
  const code = await createSession();
  const tooEarly = await request(app)
    .post(`/api/v1/sessions/${code}/start`)
    .set('Authorization', hostToken);
  expect(tooEarly.status).toBe(409);

  const first = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerOneToken)
    .send({ nickname: `M3 Host One ${sessionCodes.length}` });
  expect(first.status).toBe(201);

  const duplicatePlayer = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerOneToken)
    .send({ nickname: first.body.nickname });
  expect(duplicatePlayer.status).toBe(409);
  expect(duplicatePlayer.body.error.code).toBe('PLAYER_ALREADY_JOINED');

  const duplicateNickname = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerTwoToken)
    .send({ nickname: first.body.nickname });
  expect(duplicateNickname.status).toBe(409);
  expect(duplicateNickname.body.error.code).toBe('NICKNAME_TAKEN');

  const second = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerTwoToken)
    .send({ nickname: `M3 Host Two ${sessionCodes.length}` });
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  expect(first.body.avatar).not.toBe(second.body.avatar);
  expect(first.body.position).toBe(1);

  const started = await request(app)
    .post(`/api/v1/sessions/${code}/start`)
    .set('Authorization', hostToken);
  expect(started.status).toBe(200);
  expect(started.body.status).toBe('RUNNING');
  expect(started.body.current_position).toBe(1);
  expect(started.body.question_started_at).toBeTruthy();
});

test('a session enforces player-role access and sequential question advancement', async () => {
  const code = await createSession(2);
  const forbidden = await request(app)
    .post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', adminToken)
    .send({ nickname: `M3 Spectator ${sessionCodes.length}` });
  expect(forbidden.status).toBe(403);

  const first = await request(app).post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerOneToken).send({ nickname: `M3 Cap One ${sessionCodes.length}` });
  const second = await request(app).post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', playerTwoToken).send({ nickname: `M3 Cap Two ${sessionCodes.length}` });
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  const full = await request(app).post(`/api/v1/sessions/${code}/join`)
    .set('Authorization', extraPlayerToken).send({ nickname: `M3 Cap Three ${sessionCodes.length}` });
  expect(full.status).toBe(409);
  expect(full.body.error.code).toBe('SESSION_FULL');

  await request(app).post(`/api/v1/sessions/${code}/start`).set('Authorization', hostToken);
  const skip = await request(app).patch(`/api/v1/sessions/${code}`)
    .set('Authorization', hostToken).send({ current_position: 3 });
  expect(skip.status).toBe(409);
  expect(skip.body.error.code).toBe('NOT_NEXT_QUESTION');

  const next = await request(app).patch(`/api/v1/sessions/${code}`)
    .set('Authorization', hostToken).send({ current_position: 2 });
  expect(next.status).toBe(200);
  expect(next.body.current_position).toBe(2);
  expect(next.body.question_started_at).toBeTruthy();

  const nextAgain = await request(app).patch(`/api/v1/sessions/${code}`)
    .set('Authorization', hostToken).send({ current_position: 4 });
  expect(nextAgain.status).toBe(409);
  expect(nextAgain.body.error.code).toBe('NOT_NEXT_QUESTION');

  await request(app).patch(`/api/v1/sessions/${code}`)
    .set('Authorization', hostToken).send({ current_position: 3 });
  const pastEnd = await request(app).patch(`/api/v1/sessions/${code}`)
    .set('Authorization', hostToken).send({ current_position: 4 });
  expect(pastEnd.status).toBe(409);
  expect(pastEnd.body.error.code).toBe('NO_MORE_QUESTIONS');
});

test('question event hides correctness and server scores the roller from the selected choice', async () => {
  const game = await createRunningGame();
  const rolled = await forceEvent(game, 'QUESTION');
  expect(rolled.status).toBe(200);
  expect(rolled.body.state.pending_event_type).toBe('QUESTION');

  const questionResponse = await request(app)
    .get(`/api/v1/sessions/${game.code}/question`)
    .set('Authorization', playerOneToken);
  expect(questionResponse.status).toBe(200);
  expect(questionResponse.body.question_id).toBeTruthy();
  expect(questionResponse.body.choices).toHaveLength(4);
  expect(questionResponse.body.choices.every((choice) => !Object.hasOwn(choice, 'is_correct'))).toBe(true);

  const question = await Question.findByPk(questionResponse.body.question_id);
  const correctChoice = await Choice.findOne({
    where: { question_id: question.question_id, is_correct: true },
  });
  const secondQuestion = await Question.findOne({
    where: { set_id: question.set_id, question_id: { [Op.ne]: question.question_id } },
  });
  const invalidChoice = await Choice.findOne({ where: { question_id: secondQuestion.question_id } });
  const wrongRoller = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerTwoToken)
    .send({ question_id: question.question_id, choice_id: correctChoice.choice_id });
  expect(wrongRoller.status).toBe(409);
  expect(wrongRoller.body.error.code).toBe('NOT_YOUR_TURN');

  const unseated = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', hostToken)
    .send({ question_id: question.question_id, choice_id: correctChoice.choice_id });
  expect(unseated.status).toBe(403);
  expect(await Answer.count({ where: { player_id: game.first.player_id, question_id: question.question_id } })).toBe(0);

  const invalid = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerOneToken)
    .send({ question_id: question.question_id, choice_id: invalidChoice.choice_id });
  expect(invalid.status).toBe(400);
  expect(await Answer.count({ where: { player_id: game.first.player_id, question_id: question.question_id } })).toBe(0);

  const answer = await request(app)
    .post(`/api/v1/sessions/${game.code}/events/answer`)
    .set('Authorization', playerOneToken)
    .send({
      question_id: question.question_id,
      choice_id: correctChoice.choice_id,
      is_correct: false,
      elapsed_ms: 999999,
      score: 999999,
    });
  expect(answer.status).toBe(200);
  expect(answer.body.is_correct).toBe(true);

  const savedPlayer = await Player.findByPk(game.first.player_id);
  expect(savedPlayer.position).toBe(12);

  const duplicate = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerOneToken)
    .send({ question_id: question.question_id, choice_id: correctChoice.choice_id });
  expect(duplicate.status).toBe(409);
});

test('late answers are recorded as timeout outcomes and move the roller back by three', async () => {
  const game = await createRunningGame();
  const rolled = await forceEvent(game, 'QUESTION');
  expect(rolled.status).toBe(200);

  const questionResponse = await request(app)
    .get(`/api/v1/sessions/${game.code}/question`)
    .set('Authorization', playerOneToken);
  const question = await Question.findByPk(questionResponse.body.question_id);
  const choice = await Choice.findOne({ where: { question_id: question.question_id } });
  await GameSession.update(
    { question_started_at: new Date(Date.now() - 16000) },
    { where: { join_pin: game.code } }
  );

  const late = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerOneToken)
    .send({ question_id: question.question_id, choice_id: choice.choice_id });
  expect(late.status).toBe(409);
  expect(late.body.error.code).toBe('QUESTION_TIMEOUT');
  expect((await Player.findByPk(game.first.player_id)).position).toBe(7);
  const savedTimeout = await Answer.findOne({
    where: { player_id: game.first.player_id, question_id: question.question_id },
  });
  expect(savedTimeout.choice_id).toBeNull();
  expect(savedTimeout.is_correct).toBe(false);
});

test('a wrong answer moves the roller back two tiles', async () => {
  const game = await createRunningGame();
  const rolled = await forceEvent(game, 'QUESTION');
  expect(rolled.status).toBe(200);
  const question = await Question.findOne({ where: { set_id: questionSetId }, order: [['position', 'ASC']] });
  const wrongChoice = await Choice.findOne({
    where: { question_id: question.question_id, is_correct: false },
  });

  const answer = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerOneToken)
    .send({ question_id: question.question_id, choice_id: wrongChoice.choice_id });
  expect(answer.status).toBe(200);
  expect(answer.body.outcome).toBe('WRONG');
  expect((await Player.findByPk(game.first.player_id)).position).toBe(8);
});

test('a board snake is applied after a wrong-answer penalty', async () => {
  const game = await createRunningGame();
  const rolled = await forceEvent(game, 'QUESTION', 89);
  expect(rolled.status).toBe(200);
  const question = await Question.findOne({
    where: { set_id: questionSetId },
    order: [['position', 'ASC']],
  });
  const wrongChoice = await Choice.findOne({
    where: { question_id: question.question_id, is_correct: false },
  });

  const answer = await request(app)
    .post(`/api/v1/sessions/${game.code}/answers`)
    .set('Authorization', playerOneToken)
    .send({ question_id: question.question_id, choice_id: wrongChoice.choice_id });
  expect(answer.status).toBe(200);
  expect((await Player.findByPk(game.first.player_id)).position).toBe(52);
});

test('a roll timeout is committed as a skipped turn and the next player becomes roller', async () => {
  const game = await createRunningGame();
  await GameSession.update(
    { turn_started_at: new Date(Date.now() - 11000) },
    { where: { join_pin: game.code } }
  );

  const expired = await request(app)
    .post(`/api/v1/sessions/${game.code}/roll`)
    .set('Authorization', playerOneToken);
  expect(expired.status).toBe(409);
  expect(expired.body.error.code).toBe('TURN_TIMEOUT');
  const session = await GameSession.findOne({ where: { join_pin: game.code } });
  expect(session.current_player_id).toBe(game.second.player_id);

  const nextRoll = jest.spyOn(gameRandom, 'rollDie').mockReturnValue(1);
  try {
    const response = await request(app)
      .post(`/api/v1/sessions/${game.code}/roll`)
      .set('Authorization', playerTwoToken);
    expect(response.status).toBe(200);
  } finally {
    nextRoll.mockRestore();
  }
});

test('question advancement reports a committed turn timeout instead of succeeding', async () => {
  const game = await createRunningGame();
  await GameSession.update(
    { turn_started_at: new Date(Date.now() - 11000) },
    { where: { join_pin: game.code } }
  );

  const advance = await request(app)
    .patch(`/api/v1/sessions/${game.code}`)
    .set('Authorization', hostToken)
    .send({ current_position: 2 });
  expect(advance.status).toBe(409);
  expect(advance.body.error.code).toBe('TURN_TIMEOUT');
  const session = await GameSession.findOne({ where: { join_pin: game.code } });
  expect(session.current_player_id).toBe(game.second.player_id);
  expect(session.current_position).toBe(1);
});

test('punishment clamps the target to tile one and early close is rejected', async () => {
  const game = await createRunningGame();
  const earlyClose = await request(app)
    .post(`/api/v1/sessions/${game.code}/close`)
    .set('Authorization', hostToken);
  expect(earlyClose.status).toBe(409);

  const rolled = await forceEvent(game, 'PUNISHMENT');
  expect(rolled.status).toBe(200);
  const target = await Player.findByPk(game.second.player_id);
  await target.update({ position: 3 });

  const punishment = await request(app)
    .post(`/api/v1/sessions/${game.code}/events/punishment`)
    .set('Authorization', playerOneToken)
    .send({ target_player_id: target.player_id, deduction: 6 });
  expect(punishment.status).toBe(200);
  expect((await Player.findByPk(target.player_id)).position).toBe(1);
});

test('players finish in order, the game auto-closes when all finish, and leaderboard uses finish order', async () => {
  const since = new Date(Date.now() - 1000).toISOString();
  const game = await createRunningGame(2);
  await Player.update({ position: 99 }, { where: { player_id: game.first.player_id } });
  const firstRoll = jest.spyOn(gameRandom, 'rollDie').mockReturnValue(1);
  const eventRoll = jest.spyOn(gameRandom, 'chooseEvent').mockReturnValue('PUNISHMENT');
  try {
    const firstFinish = await request(app)
      .post(`/api/v1/sessions/${game.code}/roll`)
      .set('Authorization', playerOneToken);
    expect(firstFinish.status).toBe(200);
    expect(firstFinish.body.state.status).toBe('RUNNING');
  } finally {
    firstRoll.mockRestore();
    eventRoll.mockRestore();
  }

  await Player.update({ position: 9 }, { where: { player_id: game.second.player_id } });
  await GameSession.update({
    current_player_id: game.second.player_id,
    turn_started_at: new Date(),
    pending_event_type: null,
    pending_event_tile: null,
  }, { where: { join_pin: game.code } });
  const punishmentRoll = jest.spyOn(gameRandom, 'rollDie').mockReturnValue(1);
  const punishmentEvent = jest.spyOn(gameRandom, 'chooseEvent').mockReturnValue('PUNISHMENT');
  try {
    const event = await request(app)
      .post(`/api/v1/sessions/${game.code}/roll`)
      .set('Authorization', playerTwoToken);
    expect(event.status).toBe(200);
  } finally {
    punishmentRoll.mockRestore();
    punishmentEvent.mockRestore();
  }
  const targetFinishedPlayer = await request(app)
    .post(`/api/v1/sessions/${game.code}/events/punishment`)
    .set('Authorization', playerTwoToken)
    .send({ target_player_id: game.first.player_id, deduction: 1 });
  expect(targetFinishedPlayer.status).toBe(200);
  expect((await Player.findByPk(game.first.player_id)).finish_order).toBe(1);

  await Player.update({ position: 99 }, { where: { player_id: game.second.player_id } });
  const secondRoll = jest.spyOn(gameRandom, 'rollDie').mockReturnValue(1);
  const noEvent = jest.spyOn(gameRandom, 'chooseEvent').mockReturnValue('PUNISHMENT');
  try {
    const secondFinish = await request(app)
      .post(`/api/v1/sessions/${game.code}/roll`)
      .set('Authorization', playerTwoToken);
    expect(secondFinish.status).toBe(200);
    expect(secondFinish.body.state.status).toBe('CLOSED');
  } finally {
    secondRoll.mockRestore();
    noEvent.mockRestore();
  }

  const leaderboard = await request(app)
    .get(`/api/v1/sessions/${game.code}/leaderboard?limit=10`)
    .set('Authorization', hostToken);
  expect(leaderboard.status).toBe(200);
  expect(leaderboard.body.players.map((player) => player.finish_order)).toEqual([1, 2]);

  const hubResults = await request(app)
    .get(`/api/v1/results?since=${encodeURIComponent(since)}`)
    .set('X-Hub-Key', hubApiKey);
  expect(hubResults.status).toBe(200);
  const completedGame = hubResults.body.results.find((result) => result.session_code === game.code);
  expect(completedGame.players.every((player) => player.completed)).toBe(true);
});
