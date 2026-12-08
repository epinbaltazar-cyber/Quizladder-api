'use strict';

const { QueryTypes } = require('sequelize');

const QUESTION_SET_TITLE = 'Automatic check demo set';
const SESSION_PIN = '640001';

const questionData = [
  {
    question_text: 'How many sides does a triangle have?',
    tier: 1,
    choices: [
      { choice_text: 'Three', is_correct: true },
      { choice_text: 'Four', is_correct: false },
      { choice_text: 'Five', is_correct: false },
      { choice_text: 'Six', is_correct: false },
    ],
  },
  {
    question_text: 'Which planet is known as the Red Planet?',
    tier: 2,
    choices: [
      { choice_text: 'Mars', is_correct: true },
      { choice_text: 'Venus', is_correct: false },
      { choice_text: 'Jupiter', is_correct: false },
      { choice_text: 'Saturn', is_correct: false },
    ],
  },
  {
    question_text: 'What is the largest ocean on Earth?',
    tier: 3,
    choices: [
      { choice_text: 'Pacific Ocean', is_correct: true },
      { choice_text: 'Atlantic Ocean', is_correct: false },
      { choice_text: 'Indian Ocean', is_correct: false },
      { choice_text: 'Arctic Ocean', is_correct: false },
    ],
  },
];

async function select(queryInterface, sql, replacements) {
  return queryInterface.sequelize.query(sql, {
    replacements,
    type: QueryTypes.SELECT,
  });
}

module.exports = {
  async up(queryInterface) {
    const users = await select(
      queryInterface,
      'SELECT user_id, school_id FROM users WHERE school_id IN (:schoolIds)',
      { schoolIds: ['2099-0001', '2099-0002', '2099-0003'] }
    );
    const userIds = new Map(users.map((user) => [user.school_id, user.user_id]));
    const requiredUsers = ['2099-0001', '2099-0002', '2099-0003'];
    if (requiredUsers.some((schoolId) => !userIds.has(schoolId))) {
      throw new Error('The finished-game seed requires the three demo player accounts.');
    }

    const startedAt = new Date('2026-11-25T01:00:00.000Z');
    const endedAt = new Date('2026-11-25T02:00:00.000Z');

    await queryInterface.bulkInsert('question_sets', [{
      host_id: userIds.get('2099-0001'),
      title: QUESTION_SET_TITLE,
      subject: 'General knowledge',
      is_public: true,
      created_at: startedAt,
    }]);
    const [questionSet] = await select(
      queryInterface,
      'SELECT set_id FROM question_sets WHERE title = :title',
      { title: QUESTION_SET_TITLE }
    );
    if (!questionSet) throw new Error('The finished-game question set was not created.');

    await queryInterface.bulkInsert(
      'questions',
      questionData.map(({ question_text, tier }, index) => ({
        set_id: questionSet.set_id,
        question_text,
        tier,
        position: index + 1,
        created_at: startedAt,
      }))
    );
    const questions = await select(
      queryInterface,
      'SELECT question_id, question_text FROM questions WHERE set_id = :setId',
      { setId: questionSet.set_id }
    );
    if (questions.length !== questionData.length) {
      throw new Error('The finished-game seed did not create all questions.');
    }
    const questionIds = new Map(questions.map((question) => [question.question_text, question.question_id]));

    const choicesToCreate = questionData.flatMap((question) =>
      question.choices.map((choice, index) => ({
        question_id: questionIds.get(question.question_text),
        ...choice,
        position: index + 1,
      }))
    );
    await queryInterface.bulkInsert('choices', choicesToCreate);
    const choices = await select(
      queryInterface,
      `SELECT c.choice_id, c.question_id, c.choice_text
       FROM choices c
       JOIN questions q ON q.question_id = c.question_id
       WHERE q.set_id = :setId`,
      { setId: questionSet.set_id }
    );
    const correctChoiceIds = new Map(
      choices
        .filter((choice) => ['Three', 'Mars', 'Pacific Ocean'].includes(choice.choice_text))
        .map((choice) => [choice.question_id, choice.choice_id])
    );

    await queryInterface.bulkInsert('game_sessions', [{
      set_id: questionSet.set_id,
      host_id: userIds.get('2099-0001'),
      join_pin: SESSION_PIN,
      status: 'CLOSED',
      max_players: 4,
      started_at: startedAt,
      ended_at: endedAt,
      created_at: startedAt,
    }]);
    const [session] = await select(
      queryInterface,
      'SELECT session_id FROM game_sessions WHERE join_pin = :pin',
      { pin: SESSION_PIN }
    );
    if (!session) throw new Error('The finished-game session was not created.');

    const playersToCreate = [
      { school_id: '2099-0001', nickname: 'Maya', score: 95, avatar: 'RED', finish_order: 1 },
      { school_id: '2099-0002', nickname: 'Luis', score: 84, avatar: 'BLUE', finish_order: 2 },
      { school_id: '2099-0003', nickname: 'Ana', score: 76, avatar: 'GREEN', finish_order: 3 },
    ];
    await queryInterface.bulkInsert(
      'players',
      playersToCreate.map((player) => ({
        session_id: session.session_id,
        user_id: userIds.get(player.school_id),
        nickname: player.nickname,
        score: player.score,
        position: 100,
        avatar: player.avatar,
        finish_order: player.finish_order,
        finished_at: endedAt,
        joined_at: startedAt,
      }))
    );
    const players = await select(
      queryInterface,
      'SELECT player_id, nickname FROM players WHERE session_id = :sessionId',
      { sessionId: session.session_id }
    );
    if (players.length !== playersToCreate.length) {
      throw new Error('The finished-game seed did not create all players.');
    }

    const answers = players.flatMap((player) =>
      questions.map((question) => ({
        player_id: player.player_id,
        question_id: question.question_id,
        choice_id: correctChoiceIds.get(question.question_id),
        is_correct: true,
        answered_at: endedAt,
      }))
    );
    await queryInterface.bulkInsert('answers', answers);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('game_sessions', { join_pin: SESSION_PIN }, {});
    await queryInterface.bulkDelete('question_sets', { title: QUESTION_SET_TITLE }, {});
  },
};
