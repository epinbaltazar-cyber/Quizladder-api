'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('question_sets', 'cover_url', {
        type: Sequelize.STRING(2048),
        allowNull: true,
      }, { transaction });
      await queryInterface.addColumn('questions', 'position', {
        type: Sequelize.INTEGER,
        allowNull: true,
      }, { transaction });
      await queryInterface.addColumn('choices', 'position', {
        type: Sequelize.INTEGER,
        allowNull: true,
      }, { transaction });

      await queryInterface.sequelize.query(
        `WITH ranked AS (
           SELECT question_id, ROW_NUMBER() OVER (PARTITION BY set_id ORDER BY question_id) AS position
           FROM questions
         )
         UPDATE questions AS question
         SET position = ranked.position
         FROM ranked
         WHERE question.question_id = ranked.question_id`,
        { transaction }
      );
      await queryInterface.sequelize.query(
        `WITH ranked AS (
           SELECT choice_id, ROW_NUMBER() OVER (PARTITION BY question_id ORDER BY choice_id) AS position
           FROM choices
         )
         UPDATE choices AS choice
         SET position = ranked.position
         FROM ranked
         WHERE choice.choice_id = ranked.choice_id`,
        { transaction }
      );

      await queryInterface.changeColumn('questions', 'position', {
        type: Sequelize.INTEGER,
        allowNull: false,
      }, { transaction });
      await queryInterface.changeColumn('choices', 'position', {
        type: Sequelize.INTEGER,
        allowNull: false,
      }, { transaction });
      await queryInterface.addIndex('questions', ['set_id', 'position'], {
        unique: true,
        name: 'uq_questions_set_position',
        transaction,
      });
      await queryInterface.addIndex('choices', ['question_id', 'position'], {
        unique: true,
        name: 'uq_choices_question_position',
        transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('choices', 'uq_choices_question_position', { transaction });
      await queryInterface.removeIndex('questions', 'uq_questions_set_position', { transaction });
      await queryInterface.removeColumn('choices', 'position', { transaction });
      await queryInterface.removeColumn('questions', 'position', { transaction });
      await queryInterface.removeColumn('question_sets', 'cover_url', { transaction });
    });
  },
};
