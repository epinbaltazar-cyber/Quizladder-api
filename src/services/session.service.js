'use strict';

const { randomInt } = require('node:crypto');
const { sequelize, GameSession, Player, QuestionSet, Question, Choice, Answer } = require('../models');
const { Op } = require('sequelize');
const { AVATARS } = require('../config/board');
const gameRandom = require('../utils/game-random');
const {
  moveByRoll,
  applyBoardRedirect,
  applyQuestionOutcome,
  rankByFinishOrder,
} = require('../utils/gameplay-rules');
const { forbidden, notFound, conflict, badRequest } = require('../errors/app-error');

const ROLL_TIMEOUT_MS = 10_000;
const QUESTION_TIMEOUT_MS = 15_000;

function sessionCode() {
  return String(randomInt(100000, 1000000));
}

async function findSession(code, transaction, lock = false) {
  const session = await GameSession.findOne({
    where: { join_pin: code },
    transaction,
    ...(lock && transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!session) throw notFound('SESSION_NOT_FOUND', 'No game session has that code.');
  return session;
}

async function playersFor(session, transaction) {
  return Player.findAll({
    where: { session_id: session.session_id },
    order: [['joined_at', 'ASC'], ['player_id', 'ASC']],
    transaction,
  });
}

function playerJson(player) {
  return {
    player_id: player.player_id,
    nickname: player.nickname,
    avatar: player.avatar,
    position: player.position,
    finish_order: player.finish_order,
    finished_at: player.finished_at,
  };
}

async function sessionJson(session, transaction) {
  const players = await playersFor(session, transaction);
  return {
    code: session.join_pin,
    set_id: session.set_id,
    status: session.status,
    max_players: session.max_players,
    current_position: session.current_position,
    current_player_id: session.current_player_id,
    turn_started_at: session.turn_started_at,
    question_started_at: session.question_started_at,
    pending_event_type: session.pending_event_type,
    pending_event_tile: session.pending_event_tile,
    last_roll: session.last_roll,
    started_at: session.started_at,
    ended_at: session.ended_at,
    players: players.map(playerJson),
  };
}

async function assertCanView(session, user, transaction) {
  if (Number(session.host_id) === Number(user.user_id)) return;
  const player = await Player.findOne({
    where: { session_id: session.session_id, user_id: user.user_id },
    transaction,
  });
  if (!player) throw forbidden('Only the host and seated players can view this session.');
}

async function assertCurrentPlayer(session, user, transaction) {
  const player = await Player.findOne({
    where: { session_id: session.session_id, user_id: user.user_id },
    transaction,
  });
  if (!player) throw forbidden('Join this game before taking part.');
  if (Number(player.player_id) !== Number(session.current_player_id)) {
    throw conflict('NOT_YOUR_TURN', 'Only the current roller can take this action.');
  }
  if (player.finish_order !== null) {
    throw conflict('PLAYER_FINISHED', 'A player who finished cannot take another turn.');
  }
  return player;
}

async function questionAt(session, transaction) {
  const questions = await Question.findAll({
    where: { set_id: session.set_id },
    order: [['position', 'ASC'], ['question_id', 'ASC']],
    transaction,
  });
  return questions[session.current_position - 1] || null;
}

async function finishPlayerIfNeeded(session, player, transaction, now) {
  if (Number(player.position) !== 100 || player.finish_order !== null) return;
  const finishedCount = await Player.count({
    where: { session_id: session.session_id, finish_order: { [Op.ne]: null } },
    transaction,
  });
  await player.update({ finish_order: finishedCount + 1, finished_at: now }, { transaction });
}

async function resolveBoardTile(session, player, transaction, now) {
  const destination = applyBoardRedirect(player.position);
  if (destination !== player.position) {
    await player.update({ position: destination }, { transaction });
  }
  await finishPlayerIfNeeded(session, player, transaction, now);
}

async function completeTurn(session, currentPlayer, transaction, now) {
  const players = await playersFor(session, transaction);
  const unfinished = players.filter((player) => player.finish_order === null);
  if (unfinished.length === 0) {
    await session.update({
      status: 'CLOSED',
      ended_at: now,
      current_player_id: null,
      turn_started_at: null,
      pending_event_type: null,
      pending_event_tile: null,
    }, { transaction });
    return;
  }

  const currentIndex = players.findIndex((player) => (
    Number(player.player_id) === Number(currentPlayer.player_id)
  ));
  let nextPlayer = null;
  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = players[(currentIndex + offset) % players.length];
    if (candidate.finish_order === null) {
      nextPlayer = candidate;
      break;
    }
  }
  if (!nextPlayer) throw new Error('Unable to find the next unfinished player.');

  await session.update({
    current_player_id: nextPlayer.player_id,
    turn_started_at: now,
    pending_event_type: null,
    pending_event_tile: null,
  }, { transaction });
}

async function expireIfNeeded(session, transaction, now) {
  if (session.status !== 'RUNNING') return null;
  const elapsedTurn = session.turn_started_at
    ? now.getTime() - new Date(session.turn_started_at).getTime()
    : 0;

  if (session.pending_event_type === 'QUESTION') {
    const elapsedQuestion = session.question_started_at
      ? now.getTime() - new Date(session.question_started_at).getTime()
      : 0;
    if (elapsedQuestion < QUESTION_TIMEOUT_MS) return null;

    const player = await Player.findByPk(session.current_player_id, { transaction, lock: transaction.LOCK.UPDATE });
    const question = await questionAt(session, transaction);
    if (!player || !question) throw conflict('QUESTION_UNAVAILABLE', 'The current question is unavailable.');
    const existing = await Answer.findOne({
      where: { player_id: player.player_id, question_id: question.question_id },
      transaction,
    });
    if (!existing) {
      await Answer.create({
        player_id: player.player_id,
        question_id: question.question_id,
        choice_id: null,
        is_correct: false,
        answered_at: now,
      }, { transaction });
      await player.update({
        position: applyQuestionOutcome(player.position, 'TIMEOUT'),
      }, { transaction });
      await resolveBoardTile(session, player, transaction, now);
    }
    await completeTurn(session, player, transaction, now);
    return 'QUESTION_TIMEOUT';
  }

  if (elapsedTurn < ROLL_TIMEOUT_MS) return null;
  const player = await Player.findByPk(session.current_player_id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!player) throw conflict('CURRENT_PLAYER_UNAVAILABLE', 'The current player is unavailable.');
  await completeTurn(session, player, transaction, now);
  return 'TURN_TIMEOUT';
}

async function processExpiration(code) {
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    return expireIfNeeded(session, transaction, new Date());
  });
}

function throwTimeout(timeout) {
  if (timeout === 'QUESTION_TIMEOUT') {
    throw conflict('QUESTION_TIMEOUT', 'The question timer expired; the timeout penalty was applied.');
  }
  if (timeout === 'TURN_TIMEOUT') {
    throw conflict('TURN_TIMEOUT', 'The turn expired and was skipped.');
  }
}

async function createSession(user, setId, maxPlayers = 4) {
  if (![2, 3, 4].includes(Number(maxPlayers))) {
    throw badRequest('INVALID_PLAYER_LIMIT', 'max_players must be between 2 and 4.');
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await sequelize.transaction(async (transaction) => {
        const questionSet = await QuestionSet.findByPk(setId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!questionSet) throw notFound('QUESTION_SET_NOT_FOUND', 'The selected question set does not exist.');
        if (Number(questionSet.host_id) !== Number(user.user_id)) {
          throw forbidden('You can only host a game with your own question set.');
        }
        const questions = await Question.findAll({
          attributes: ['question_id'],
          where: { set_id: setId },
          transaction,
        });
        if (questions.length === 0) {
          throw conflict('QUESTION_SET_EMPTY', 'Add questions before starting a game.');
        }
        const choiceCounts = await Choice.findAll({
          attributes: ['question_id', [sequelize.fn('COUNT', sequelize.col('choice_id')), 'choice_count']],
          where: { question_id: questions.map((question) => question.question_id) },
          group: ['question_id'],
          raw: true,
          transaction,
        });
        const countsByQuestion = new Map(
          choiceCounts.map((entry) => [Number(entry.question_id), Number(entry.choice_count)])
        );
        if (questions.some((question) => countsByQuestion.get(question.question_id) !== 4)) {
          throw conflict('QUESTION_SET_NOT_PLAYABLE', 'Every gameplay question must have exactly four choices.');
        }
        const session = await GameSession.create({
          set_id: setId,
          host_id: user.user_id,
          join_pin: sessionCode(),
          status: 'LOBBY',
          max_players: maxPlayers,
        }, { transaction });
        return sessionJson(session, transaction);
      });
    } catch (error) {
      if (error.name !== 'SequelizeUniqueConstraintError') throw error;
      if (attempt === 4) {
        throw conflict('SESSION_CODE_UNAVAILABLE', 'A unique session code could not be allocated. Try again.');
      }
    }
  }
}

async function joinSession(code, user, nickname) {
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (session.status !== 'LOBBY') throw conflict('SESSION_NOT_OPEN', 'Players can only join an open lobby.');

    const existingPlayer = await Player.findOne({
      where: { session_id: session.session_id, user_id: user.user_id },
      transaction,
    });
    if (existingPlayer) throw conflict('PLAYER_ALREADY_JOINED', 'You already joined this game.');

    const currentCount = await Player.count({
      where: { session_id: session.session_id },
      transaction,
    });
    if (currentCount >= session.max_players) throw conflict('SESSION_FULL', 'This game has no open player seats.');

    const usedAvatars = await Player.findAll({
      attributes: ['avatar'],
      where: { session_id: session.session_id },
      transaction,
    });
    const used = new Set(usedAvatars.map((player) => player.avatar));
    const avatar = AVATARS.find((candidate) => !used.has(candidate));
    if (!avatar) throw conflict('SESSION_FULL', 'This game has no available avatars.');

    const player = await Player.create({
      session_id: session.session_id,
      user_id: user.user_id,
      nickname,
      avatar,
      position: 1,
      last_seen_at: new Date(),
    }, { transaction });
    return playerJson(player);
  });
}

async function startSession(code, user) {
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (Number(session.host_id) !== Number(user.user_id)) {
      throw forbidden('Only the host can start this game.');
    }
    if (session.status !== 'LOBBY') throw conflict('SESSION_NOT_OPEN', 'Only an open lobby can be started.');
    const players = await playersFor(session, transaction);
    if (players.length < 2) throw conflict('NOT_ENOUGH_PLAYERS', 'At least two players must join before starting.');
    const question = await questionAt(session, transaction);
    if (!question) throw conflict('QUESTION_SET_EMPTY', 'Add questions before starting a game.');

    const now = new Date();
    await session.update({
      status: 'RUNNING',
      started_at: now,
      current_position: 1,
      current_player_id: players[0].player_id,
      turn_started_at: now,
      question_started_at: now,
      pending_event_type: null,
      pending_event_tile: null,
      last_roll: null,
    }, { transaction });
    return sessionJson(session, transaction);
  });
}

async function getSession(code, user) {
  await processExpiration(code);
  const session = await findSession(code);
  await assertCanView(session, user);
  return sessionJson(session);
}

async function getQuestion(code, user) {
  const timeout = await processExpiration(code);
  if (timeout) throwTimeout(timeout);
  const session = await findSession(code);
  await assertCanView(session, user);
  if (session.status !== 'RUNNING' || session.pending_event_type !== 'QUESTION') {
    throw conflict('NO_ACTIVE_QUESTION', 'There is no active question event.');
  }
  const question = await questionAt(session);
  if (!question) throw conflict('QUESTION_UNAVAILABLE', 'The current question is unavailable.');
  const choices = await Choice.findAll({
    attributes: ['choice_id', 'choice_text', 'position'],
    where: { question_id: question.question_id },
    order: [['position', 'ASC'], ['choice_id', 'ASC']],
  });
  return {
    question_id: question.question_id,
    question_text: question.question_text,
    position: session.current_position,
    expires_at: new Date(new Date(session.question_started_at).getTime() + QUESTION_TIMEOUT_MS),
    choices,
  };
}

async function roll(code, user) {
  const timeout = await processExpiration(code);
  if (timeout) throwTimeout(timeout);
  const result = await sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (session.status !== 'RUNNING') throw conflict('GAME_NOT_RUNNING', 'The game is not running.');
    if (session.pending_event_type) throw conflict('EVENT_PENDING', 'Resolve the current event before rolling again.');
    const player = await assertCurrentPlayer(session, user, transaction);
    const now = new Date();
    const expired = await expireIfNeeded(session, transaction, now);
    if (expired) return { timeout: expired };

    const rollValue = gameRandom.rollDie();
    const movement = moveByRoll(player.position, rollValue);
    await player.update({ position: movement.position, last_seen_at: now }, { transaction });
    await session.update({ last_roll: rollValue }, { transaction });

    if (movement.eventTile) {
      const question = await questionAt(session, transaction);
      let eventType = gameRandom.chooseEvent();
      if (!question) eventType = 'PUNISHMENT';
      if (eventType === 'QUESTION' && question) {
        const alreadyAnswered = await Answer.findOne({
          where: { player_id: player.player_id, question_id: question.question_id },
          transaction,
        });
        if (alreadyAnswered) eventType = 'PUNISHMENT';
      }
      await session.update({
        pending_event_type: eventType,
        pending_event_tile: movement.position,
        question_started_at: eventType === 'QUESTION' ? now : session.question_started_at,
        turn_started_at: now,
      }, { transaction });
    } else {
      await resolveBoardTile(session, player, transaction, now);
      await completeTurn(session, player, transaction, now);
    }

    return {
      state: await sessionJson(session, transaction),
      roll: rollValue,
      moved_player_id: player.player_id,
      final_position: player.position,
    };
  });
  if (result.timeout) throwTimeout(result.timeout);
  return result;
}

async function answer(code, user, questionId, choiceId) {
  const timeout = await processExpiration(code);
  if (timeout) throwTimeout(timeout);
  const result = await sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (session.status !== 'RUNNING') throw conflict('GAME_NOT_RUNNING', 'The game is not running.');
    const player = await assertCurrentPlayer(session, user, transaction);
    const question = await questionAt(session, transaction);
    if (!question || Number(question.question_id) !== Number(questionId)) {
      throw conflict('QUESTION_NOT_CURRENT', 'Only the current question can be answered.');
    }
    const previousAnswer = await Answer.findOne({
      where: { player_id: player.player_id, question_id: question.question_id },
      transaction,
    });
    if (previousAnswer) throw conflict('ANSWER_ALREADY_SUBMITTED', 'You have already answered this question.');
    if (session.pending_event_type !== 'QUESTION') {
      throw conflict('NO_ACTIVE_QUESTION', 'There is no active question event.');
    }
    const selectedChoice = await Choice.findOne({
      where: { choice_id: choiceId, question_id: question.question_id },
      transaction,
    });
    if (!selectedChoice) throw badRequest('INVALID_CHOICE', 'The selected choice does not belong to this question.');

    const now = new Date();
    const expired = await expireIfNeeded(session, transaction, now);
    if (expired) return { timeout: expired };

    const isCorrect = selectedChoice.is_correct;
    const outcome = isCorrect ? 'CORRECT' : 'WRONG';
    await Answer.create({
      player_id: player.player_id,
      question_id: question.question_id,
      choice_id: selectedChoice.choice_id,
      is_correct: isCorrect,
      answered_at: now,
    }, { transaction });
    await player.update({
      position: applyQuestionOutcome(player.position, outcome),
      last_seen_at: now,
    }, { transaction });
    await resolveBoardTile(session, player, transaction, now);
    await completeTurn(session, player, transaction, now);

    return {
      is_correct: isCorrect,
      outcome,
      player: playerJson(player),
      state: await sessionJson(session, transaction),
    };
  });
  if (result.timeout) throwTimeout(result.timeout);
  return result;
}

async function punish(code, user, targetPlayerId, deduction) {
  const timeout = await processExpiration(code);
  if (timeout) throwTimeout(timeout);
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (session.status !== 'RUNNING') throw conflict('GAME_NOT_RUNNING', 'The game is not running.');
    const roller = await assertCurrentPlayer(session, user, transaction);
    if (session.pending_event_type !== 'PUNISHMENT') {
      throw conflict('NO_ACTIVE_PUNISHMENT', 'There is no active punishment event.');
    }
    const target = await Player.findOne({
      where: { session_id: session.session_id, player_id: targetPlayerId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!target || Number(target.player_id) === Number(roller.player_id)) {
      throw badRequest('INVALID_PUNISHMENT_TARGET', 'Choose another player in this game.');
    }
    const now = new Date();
    const expired = await expireIfNeeded(session, transaction, now);
    if (expired) return { timeout: expired };
    await target.update({
      position: Math.max(1, target.position - deduction),
      last_seen_at: now,
    }, { transaction });
    await resolveBoardTile(session, target, transaction, now);
    await resolveBoardTile(session, roller, transaction, now);
    await completeTurn(session, roller, transaction, now);
    return {
      target: playerJson(target),
      deduction,
      state: await sessionJson(session, transaction),
    };
  }).then((result) => {
    if (result.timeout) throwTimeout(result.timeout);
    return result;
  });
}

async function updateQuestionPosition(code, user, position) {
  const timeout = await processExpiration(code);
  if (timeout) throwTimeout(timeout);
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (Number(session.host_id) !== Number(user.user_id)) {
      throw forbidden('Only the host can advance the question.');
    }
    if (session.status !== 'RUNNING') throw conflict('GAME_NOT_RUNNING', 'The game is not running.');
    if (session.pending_event_type) throw conflict('EVENT_PENDING', 'Resolve the current event before advancing.');
    const questions = await Question.count({ where: { set_id: session.set_id }, transaction });
    if (position !== session.current_position + 1) {
      throw conflict('NOT_NEXT_QUESTION', 'Advance exactly one question at a time.');
    }
    if (position > questions) throw conflict('NO_MORE_QUESTIONS', 'There are no more questions in this set.');
    await session.update({ current_position: position, question_started_at: new Date() }, { transaction });
    return sessionJson(session, transaction);
  });
}

async function punishment(code, user, targetPlayerId, deduction) {
  if (!Number.isInteger(deduction) || deduction < 1 || deduction > 6) {
    throw badRequest('INVALID_DEDUCTION', 'deduction must be a whole number from 1 to 6.');
  }
  return punish(code, user, targetPlayerId, deduction);
}

async function closeSession(code, user) {
  await processExpiration(code);
  return sequelize.transaction(async (transaction) => {
    const session = await findSession(code, transaction, true);
    if (Number(session.host_id) !== Number(user.user_id)) {
      throw forbidden('Only the host can close this game.');
    }
    if (session.status === 'CLOSED') return sessionJson(session, transaction);
    const players = await playersFor(session, transaction);
    if (session.status !== 'RUNNING' || players.length === 0 || players.some((player) => player.finish_order === null)) {
      throw conflict('GAME_NOT_FINISHED', 'The game can close only after every player reaches tile 100.');
    }
    const now = new Date();
    await session.update({
      status: 'CLOSED',
      ended_at: now,
      current_player_id: null,
      turn_started_at: null,
      pending_event_type: null,
      pending_event_tile: null,
    }, { transaction });
    return sessionJson(session, transaction);
  });
}

async function leaderboard(code, user, limit = 10) {
  await processExpiration(code);
  const session = await findSession(code);
  await assertCanView(session, user);
  const players = await playersFor(session);
  const ranked = rankByFinishOrder(players.map(playerJson));
  return {
    code: session.join_pin,
    status: session.status,
    players: ranked.slice(0, limit),
  };
}

module.exports = {
  createSession,
  joinSession,
  startSession,
  getSession,
  getQuestion,
  roll,
  answer,
  punishment,
  updateQuestionPosition,
  closeSession,
  leaderboard,
};
