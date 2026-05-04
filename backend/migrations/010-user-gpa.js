const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('users', 'gpa', { type: DataTypes.DECIMAL(4, 2), allowNull: true });
    await queryInterface.addIndex('users', ['gpa'], { name: 'users_gpa_idx' });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeIndex('users', 'users_gpa_idx');
    await queryInterface.removeColumn('users', 'gpa');
  }
};

