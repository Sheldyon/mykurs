const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('attachments', 'original_name', {
      type: DataTypes.STRING(255),
      allowNull: true
    });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeColumn('attachments', 'original_name');
  }
};

