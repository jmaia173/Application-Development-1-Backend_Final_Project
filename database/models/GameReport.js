const { DataTypes } = require('sequelize');

module.exports = (sequelize) =>
  sequelize.define('GameReport', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    homeScore: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0 } },
    awayScore: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0 } },
    notes: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM('pending', 'approved', 'rejected'),
      allowNull: false,
      defaultValue: 'pending'
    },
    reviewedAt: { type: DataTypes.DATE, allowNull: true }
  });
