'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkUpdate(
      'users',
      { role: 'HOST' },
      { email: ['alice.host@aklatarena.test', 'ben.castro@aklatarena.test'] }
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate(
      'users',
      { role: 'PLAYER' },
      { email: ['alice.host@aklatarena.test', 'ben.castro@aklatarena.test'] }
    );
  },
};
