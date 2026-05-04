const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    // allow up to 100.00
    await queryInterface.changeColumn('users', 'gpa', { type: DataTypes.DECIMAL(5, 2), allowNull: true });
  },

  async down({ context: queryInterface }) {
    await queryInterface.changeColumn('users', 'gpa', { type: DataTypes.DECIMAL(4, 2), allowNull: true });
  }
};

