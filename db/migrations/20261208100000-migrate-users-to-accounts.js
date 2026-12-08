'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'user_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.addColumn('users', 'school_id', {
      type: Sequelize.STRING(20),
      allowNull: true,
    });
    await queryInterface.addColumn('users', 'full_name', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
    await queryInterface.addColumn('users', 'role', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'PLAYER',
    });
    await queryInterface.addColumn('users', 'created_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.sequelize.query(
      `UPDATE users
       SET user_id = id,
           school_id = '2099-' || CASE
             WHEN id < 10000 THEN LPAD(id::text, 4, '0')
             ELSE id::text
           END,
           full_name = name,
           created_at = "createdAt",
           password = NULL`
    );
    await queryInterface.changeColumn('users', 'user_id', {
      type: Sequelize.INTEGER,
      allowNull: false,
      unique: true,
    });
    await queryInterface.changeColumn('users', 'school_id', {
      type: Sequelize.STRING(20),
      allowNull: false,
      unique: true,
    });
    await queryInterface.changeColumn('users', 'full_name', {
      type: Sequelize.STRING(100),
      allowNull: false,
    });
    await queryInterface.changeColumn('users', 'created_at', {
      type: Sequelize.DATE,
      allowNull: false,
    });
    await queryInterface.sequelize.query(`
      CREATE FUNCTION sync_users_auth_columns() RETURNS trigger AS $$
      BEGIN
        IF NEW.user_id IS NULL THEN NEW.user_id := NEW.id; END IF;
        IF NEW.school_id IS NULL THEN
          NEW.school_id := '2099-' || CASE
            WHEN NEW.user_id < 10000 THEN LPAD(NEW.user_id::text, 4, '0')
            ELSE NEW.user_id::text
          END;
        END IF;
        IF NEW.full_name IS NULL THEN NEW.full_name := NEW.name; END IF;
        IF NEW.name IS NULL THEN NEW.name := NEW.full_name; END IF;
        IF NEW.created_at IS NULL THEN NEW.created_at := COALESCE(NEW."createdAt", CURRENT_TIMESTAMP); END IF;
        IF NEW."createdAt" IS NULL THEN NEW."createdAt" := NEW.created_at; END IF;
        NEW.password := NULL;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      CREATE TRIGGER sync_users_auth_columns_before_insert
      BEFORE INSERT ON users
      FOR EACH ROW EXECUTE FUNCTION sync_users_auth_columns();
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      'DROP TRIGGER sync_users_auth_columns_before_insert ON users'
    );
    await queryInterface.sequelize.query('DROP FUNCTION sync_users_auth_columns()');
    await queryInterface.sequelize.query(
      "UPDATE users SET password = 'not-usable-after-rollback' WHERE password IS NULL"
    );
    await queryInterface.changeColumn('users', 'password', {
      type: Sequelize.STRING,
      allowNull: false,
    });
    await queryInterface.removeColumn('users', 'created_at');
    await queryInterface.removeColumn('users', 'role');
    await queryInterface.removeColumn('users', 'full_name');
    await queryInterface.removeColumn('users', 'school_id');
    await queryInterface.removeColumn('users', 'user_id');
  },
};
