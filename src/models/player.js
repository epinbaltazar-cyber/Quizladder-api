module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Player',
    {
      player_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      session_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      nickname: { type: DataTypes.STRING(24), allowNull: false },
      score: { type: DataTypes.INTEGER, defaultValue: 0 },
      position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      avatar: { type: DataTypes.STRING(10), allowNull: false },
      finish_order: { type: DataTypes.INTEGER },
      finished_at: { type: DataTypes.DATE },
      last_seen_at: { type: DataTypes.DATE },
    },
    { tableName: 'players', timestamps: true, createdAt: 'joined_at', updatedAt: false }
  );