const crypto = require('crypto');
const { DataTypes } = require('sequelize');

const { hashPassword } = require('../src/utils/password');

module.exports = {
  async up({ context: queryInterface }) {
    const email = (process.env.INSTRUCTOR_EMAIL || 'instructor@bgtu.local').toLowerCase();
    const name = process.env.INSTRUCTOR_NAME || 'Инструктор';
    const password = process.env.INSTRUCTOR_PASSWORD || 'instructor123';

    const [rows] = await queryInterface.sequelize.query('SELECT user_id FROM users WHERE email = :email LIMIT 1', {
      replacements: { email }
    });
    if (rows?.length) return;

    const password_hash = await hashPassword(password);

    await queryInterface.bulkInsert('users', [
      {
        user_id: crypto.randomUUID(),
        name,
        email,
        password_hash,
        role: 'instructor',
        created_at: new Date()
      }
    ]);
  },

  async down({ context: queryInterface }) {
    const email = (process.env.INSTRUCTOR_EMAIL || 'instructor@bgtu.local').toLowerCase();
    await queryInterface.bulkDelete('users', { email }, { limit: 1 });

    // keep enum type, it's shared
    // DataTypes imported so migration file is consistent with others
    void DataTypes;
  }
};

