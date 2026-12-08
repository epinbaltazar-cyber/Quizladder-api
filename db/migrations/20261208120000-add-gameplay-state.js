'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('game_sessions', 'current_position', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 1,
    });
    await queryInterface.addColumn('game_sessions', 'current_player_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'players', key: 'player_id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('game_sessions', 'turn_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('game_sessions', 'question_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('game_sessions', 'pending_event_type', {
      type: Sequelize.STRING(20),
      allowNull: true,
    });
    await queryInterface.addColumn('game_sessions', 'pending_event_tile', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.addColumn('game_sessions', 'last_roll', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });

    await queryInterface.addColumn('players', 'position', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 1,
    });
    await queryInterface.addColumn('players', 'avatar', {
      type: Sequelize.STRING(10),
      allowNull: true,
    });
    await queryInterface.addColumn('players', 'finish_order', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.addColumn('players', 'finished_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    await queryInterface.sequelize.query(`
      WITH ordered_players AS (
        SELECT player_id, ROW_NUMBER() OVER (
          PARTITION BY session_id ORDER BY joined_at ASC, player_id ASC
        ) AS player_number
        FROM players
      )
      UPDATE players AS p
      SET avatar = CASE ((o.player_number - 1) % 4)
        WHEN 0 THEN 'RED'
        WHEN 1 THEN 'BLUE'
        WHEN 2 THEN 'GREEN'
        ELSE 'YELLOW'
      END
      FROM ordered_players AS o
      WHERE p.player_id = o.player_id
    `);
    await queryInterface.sequelize.query(`
      WITH ranked_players AS (
        SELECT p.player_id, s.ended_at, ROW_NUMBER() OVER (
          PARTITION BY p.session_id ORDER BY p.score DESC, p.player_id ASC
        ) AS finish_order
        FROM players AS p
        JOIN game_sessions AS s ON s.session_id = p.session_id
        WHERE s.status = 'CLOSED' AND s.ended_at IS NOT NULL
      )
      UPDATE players AS p
      SET position = 100, finish_order = r.finish_order, finished_at = r.ended_at
      FROM ranked_players AS r
      WHERE p.player_id = r.player_id
    `);
    await queryInterface.changeColumn('players', 'avatar', {
      type: Sequelize.STRING(10),
      allowNull: false,
    });
    await queryInterface.addConstraint('players', {
      fields: ['session_id', 'avatar'],
      type: 'unique',
      name: 'uq_players_session_avatar',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('players', 'uq_players_session_avatar');
    for (const column of ['finished_at', 'finish_order', 'avatar', 'position']) {
      await queryInterface.removeColumn('players', column);
    }
    for (const column of [
      'last_roll',
      'pending_event_tile',
      'pending_event_type',
      'question_started_at',
      'turn_started_at',
      'current_player_id',
      'current_position',
    ]) {
      await queryInterface.removeColumn('game_sessions', column);
    }
  },
};
