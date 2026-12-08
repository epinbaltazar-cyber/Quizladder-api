'use strict';

const sessionService = require('../services/session.service');

async function create(req, res) {
  const session = await sessionService.createSession(
    req.user,
    req.body.set_id,
    req.body.max_players || 4
  );
  return res.status(201).json(session);
}

async function join(req, res) {
  const player = await sessionService.joinSession(
    req.params.code,
    req.user,
    req.body.nickname
  );
  return res.status(201).json(player);
}

async function start(req, res) {
  return res.status(200).json(await sessionService.startSession(req.params.code, req.user));
}

async function get(req, res) {
  return res.status(200).json(await sessionService.getSession(req.params.code, req.user));
}

async function question(req, res) {
  return res.status(200).json(await sessionService.getQuestion(req.params.code, req.user));
}

async function roll(req, res) {
  return res.status(200).json(await sessionService.roll(req.params.code, req.user));
}

async function answer(req, res) {
  const result = await sessionService.answer(
    req.params.code,
    req.user,
    req.body.question_id,
    req.body.choice_id
  );
  return res.status(200).json(result);
}

async function punish(req, res) {
  const result = await sessionService.punishment(
    req.params.code,
    req.user,
    req.body.target_player_id,
    req.body.deduction
  );
  return res.status(200).json(result);
}

async function update(req, res) {
  return res.status(200).json(await sessionService.updateQuestionPosition(
    req.params.code,
    req.user,
    req.body.current_position
  ));
}

async function close(req, res) {
  return res.status(200).json(await sessionService.closeSession(req.params.code, req.user));
}

async function leaderboard(req, res) {
  return res.status(200).json(await sessionService.leaderboard(
    req.params.code,
    req.user,
    req.query.limit || 10
  ));
}

module.exports = { create, join, start, get, question, roll, answer, punish, update, close, leaderboard };
