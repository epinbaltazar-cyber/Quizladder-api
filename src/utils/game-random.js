'use strict';

const { randomInt } = require('node:crypto');

function rollDie() {
  return randomInt(1, 7);
}

function chooseEvent() {
  return randomInt(0, 2) === 0 ? 'QUESTION' : 'PUNISHMENT';
}

module.exports = { rollDie, chooseEvent };
