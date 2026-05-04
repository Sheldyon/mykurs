const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('users', 'position', { type: DataTypes.STRING(150), allowNull: true });
    await queryInterface.addColumn('users', 'courses', { type: DataTypes.TEXT, allowNull: true });
    await queryInterface.addColumn('users', 'avatar_url', { type: DataTypes.TEXT, allowNull: true });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeColumn('users', 'avatar_url');
    await queryInterface.removeColumn('users', 'courses');
    await queryInterface.removeColumn('users', 'position');
  }
};

