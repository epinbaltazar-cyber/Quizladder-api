'use strict';

const bcrypt = require('bcryptjs');

const DEMO_PASSWORD = 'Aklat-Demo-2026';

module.exports = {
  async up(queryInterface) {
    const rounds = Number(process.env.BCRYPT_ROUNDS) || 10;
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, rounds);
    await queryInterface.bulkUpdate('users', { password_hash: passwordHash }, { password_hash: null });
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate(
      'users',
      { password_hash: null },
      { school_id: ['2099-0001', '2099-0002', '2099-0003', '2099-0004'] }
    );
  },
};
