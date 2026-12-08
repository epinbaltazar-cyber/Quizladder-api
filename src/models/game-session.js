module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'GameSession',
    {
      session_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      set_id: { type: DataTypes.INTEGER, allowNull: false },
      host_id: { type: DataTypes.INTEGER, allowNull: false },
      join_pin: { type: DataTypes.STRING(6), allowNull: false, unique: true },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'LOBBY' },
      max_players: { type: DataTypes.INTEGER, defaultValue: 4 },
      current_position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      current_player_id: { type: DataTypes.INTEGER },
      turn_started_at: { type: DataTypes.DATE },
      question_started_at: { type: DataTypes.DATE },
      pending_event_type: { type: DataTypes.STRING(20) },
      pending_event_tile: { type: DataTypes.INTEGER },
      last_roll: { type: DataTypes.INTEGER },
      started_at: { type: DataTypes.DATE },
      ended_at: { type: DataTypes.DATE },
    },
    { tableName: 'game_sessions', timestamps: true, createdAt: 'created_at', updatedAt: false }
  );