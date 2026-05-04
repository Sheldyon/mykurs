const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('users', 'blocked_at', { type: DataTypes.DATE, allowNull: true });
    await queryInterface.addColumn('users', 'blocked_reason', { type: DataTypes.STRING(500), allowNull: true });
    await queryInterface.addColumn('users', 'blocked_by', { type: DataTypes.UUID, allowNull: true });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeColumn('users', 'blocked_by');
    await queryInterface.removeColumn('users', 'blocked_reason');
    await queryInterface.removeColumn('users', 'blocked_at');
  }
};

