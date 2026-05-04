const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.changeColumn('users', 'ct_total_score', { type: DataTypes.DECIMAL(6, 2), allowNull: true });
  },

  async down({ context: queryInterface }) {
    await queryInterface.changeColumn('users', 'ct_total_score', { type: DataTypes.INTEGER, allowNull: true });
  }
};

