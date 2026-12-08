'use strict';

module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') return;

    await queryInterface.bulkInsert('users', [
      {
        school_id: '2099-0004',
        full_name: 'Local Demo Administrator',
        email: 'admin@aklatarena.test',
        role: 'ADMIN',
        created_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { school_id: '2099-0004' }, {});
  },
};
