const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('user_notes', 'updated_by', { type: DataTypes.UUID, allowNull: true });
    // backfill: updated_by = assistant_id for existing rows
    await queryInterface.sequelize.query('UPDATE user_notes SET updated_by = assistant_id WHERE updated_by IS NULL');
    await queryInterface.changeColumn('user_notes', 'updated_by', { type: DataTypes.UUID, allowNull: false });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeColumn('user_notes', 'updated_by');
  }
};

