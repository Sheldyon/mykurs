const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('users', 'first_name', { type: DataTypes.STRING(100), allowNull: true });
    await queryInterface.addColumn('users', 'last_name', { type: DataTypes.STRING(100), allowNull: true });
    await queryInterface.addColumn('users', 'middle_name', { type: DataTypes.STRING(100), allowNull: true });
    await queryInterface.addColumn('users', 'phone', { type: DataTypes.STRING(30), allowNull: true });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeColumn('users', 'phone');
    await queryInterface.removeColumn('users', 'middle_name');
    await queryInterface.removeColumn('users', 'last_name');
    await queryInterface.removeColumn('users', 'first_name');
  }
};

