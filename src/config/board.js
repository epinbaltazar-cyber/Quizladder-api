'use strict';

const EVENT_TILES = new Set([10, 25, 50, 75, 90]);
const LADDERS = Object.freeze({
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  63: 81,
  71: 91,
});
const SNAKES = Object.freeze({
  16: 6,
  48: 30,
  62: 19,
  88: 52,
  95: 75,
  97: 78,
});
const AVATARS = Object.freeze(['RED', 'BLUE', 'GREEN', 'YELLOW']);

module.exports = { EVENT_TILES, LADDERS, SNAKES, AVATARS };
