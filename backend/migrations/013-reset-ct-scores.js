module.exports = {
  async up({ context: queryInterface }) {
    await queryInterface.bulkUpdate(
      'users',
      {
        ct_subject_1: null,
        ct_subject_2: null,
        ct_subject_3: null,
        ct_score_1: null,
        ct_score_2: null,
        ct_score_3: null,
        ct_total_score: null,
        gpa: null
      },
      {}
    );
  },

  async down() {
    // irreversible
  }
};

