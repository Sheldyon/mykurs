const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.addColumn('users', 'ct_subject_1', { type: DataTypes.STRING(100), allowNull: true });
    await queryInterface.addColumn('users', 'ct_subject_2', { type: DataTypes.STRING(100), allowNull: true });
    await queryInterface.addColumn('users', 'ct_subject_3', { type: DataTypes.STRING(100), allowNull: true });

    await queryInterface.addColumn('users', 'ct_score_1', { type: DataTypes.INTEGER, allowNull: true });
    await queryInterface.addColumn('users', 'ct_score_2', { type: DataTypes.INTEGER, allowNull: true });
    await queryInterface.addColumn('users', 'ct_score_3', { type: DataTypes.INTEGER, allowNull: true });

    await queryInterface.addColumn('users', 'ct_total_score', { type: DataTypes.INTEGER, allowNull: true });

    await queryInterface.addIndex('users', ['ct_total_score'], { name: 'users_ct_total_score_idx' });
  },

  async down({ context: queryInterface }) {
    await queryInterface.removeIndex('users', 'users_ct_total_score_idx');
    await queryInterface.removeColumn('users', 'ct_total_score');
    await queryInterface.removeColumn('users', 'ct_score_3');
    await queryInterface.removeColumn('users', 'ct_score_2');
    await queryInterface.removeColumn('users', 'ct_score_1');
    await queryInterface.removeColumn('users', 'ct_subject_3');
    await queryInterface.removeColumn('users', 'ct_subject_2');
    await queryInterface.removeColumn('users', 'ct_subject_1');
  }
};

