jest.mock('../../src/models', () => ({
  sequelize: { transaction: jest.fn() },
  GameSession: { findOne: jest.fn() },
  Player: { findOne: jest.fn() },
  QuestionSet: {},
  Question: {},
  Choice: {},
  Answer: { findOne: jest.fn(), create: jest.fn() },
}));

const {
  sequelize,
  GameSession,
  Player,
  Answer,
} = require('../../src/models');
const sessionService = require('../../src/services/session.service');

beforeEach(() => {
  jest.clearAllMocks();
  sequelize.transaction.mockImplementation((work) => work({
    LOCK: { UPDATE: 'UPDATE' },
  }));
  GameSession.findOne.mockResolvedValue({
    session_id: 1,
    join_pin: '123456',
    status: 'RUNNING',
    current_player_id: 2,
    turn_started_at: new Date(),
    pending_event_type: null,
  });
  Player.findOne.mockResolvedValue(null);
});

test('answer requests from accounts not seated in the game never persist an answer', async () => {
  await expect(sessionService.answer(
    '123456',
    { user_id: 99 },
    10,
    20
  )).rejects.toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
  });

  expect(Answer.create).not.toHaveBeenCalled();
});
