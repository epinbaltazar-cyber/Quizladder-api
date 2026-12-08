'use strict';

const { EVENT_TILES, LADDERS, SNAKES } = require('../config/board');

function moveByRoll(position, roll) {
  const attempted = position + roll;
  const landed = attempted > 100 ? 100 - (attempted - 100) : attempted;
  return {
    position: Math.max(1, landed),
    eventTile: EVENT_TILES.has(landed),
  };
}

function applyBoardRedirect(position) {
  return LADDERS[position] || SNAKES[position] || position;
}

function applyQuestionOutcome(position, outcome) {
  const adjustments = { CORRECT: 2, WRONG: -2, TIMEOUT: -3 };
  if (!Object.prototype.hasOwnProperty.call(adjustments, outcome)) {
    throw new TypeError(`Unknown question outcome: ${outcome}`);
  }
  return Math.max(1, position + adjustments[outcome]);
}

function rankByFinishOrder(players) {
  const sorted = players.slice().sort((left, right) => {
    const leftFinished = left.finish_order !== null && left.finish_order !== undefined;
    const rightFinished = right.finish_order !== null && right.finish_order !== undefined;
    if (leftFinished !== rightFinished) return leftFinished ? -1 : 1;
    if (leftFinished && left.finish_order !== right.finish_order) {
      return left.finish_order - right.finish_order;
    }
    return right.position - left.position
      || String(left.nickname).localeCompare(String(right.nickname));
  });
  let rank = 0;
  return sorted.map((player) => ({
    ...player,
    rank: player.finish_order === null || player.finish_order === undefined
      ? null
      : ++rank,
  }));
}

module.exports = {
  moveByRoll,
  applyBoardRedirect,
  applyQuestionOutcome,
  rankByFinishOrder,
};
