const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    // Messages: replies + edit/delete metadata
    await queryInterface.addColumn('messages', 'reply_to_message_id', { type: DataTypes.UUID, allowNull: true });
    await queryInterface.addColumn('messages', 'edited_at', { type: DataTypes.DATE, allowNull: true });
    await queryInterface.addColumn('messages', 'deleted_at', { type: DataTypes.DATE, allowNull: true });
    await queryInterface.addColumn('messages', 'deleted_by', { type: DataTypes.UUID, allowNull: true });

    await queryInterface.addConstraint('messages', {
      fields: ['reply_to_message_id'],
      type: 'foreign key',
      name: 'messages_reply_to_message_fk',
      references: { table: 'messages', field: 'message_id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE'
    });

    await queryInterface.addConstraint('messages', {
      fields: ['deleted_by'],
      type: 'foreign key',
      name: 'messages_deleted_by_fk',
      references: { table: 'users', field: 'user_id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE'
    });

    await queryInterface.addIndex('messages', ['chat_id', 'reply_to_message_id'], { name: 'messages_chat_reply_to_idx' });
    await queryInterface.addIndex('messages', ['chat_id', 'deleted_at'], { name: 'messages_chat_deleted_at_idx' });

    // Reactions (per message, per user, per emoji)
    await queryInterface.createTable('message_reactions', {
      reaction_id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: DataTypes.UUIDV4 },
      message_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'messages', key: 'message_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      emoji: { type: DataTypes.STRING(32), allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    });

    await queryInterface.addIndex('message_reactions', ['message_id'], { name: 'message_reactions_message_idx' });
    await queryInterface.addIndex('message_reactions', ['user_id'], { name: 'message_reactions_user_idx' });
    await queryInterface.addConstraint('message_reactions', {
      fields: ['message_id', 'user_id', 'emoji'],
      type: 'unique',
      name: 'message_reactions_unique'
    });

    // Read receipts: last read per chat per user
    await queryInterface.createTable('chat_reads', {
      chat_read_id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: DataTypes.UUIDV4 },
      chat_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'chats', key: 'chat_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      user_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      last_read_at: { type: DataTypes.DATE, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    });

    await queryInterface.addIndex('chat_reads', ['chat_id'], { name: 'chat_reads_chat_idx' });
    await queryInterface.addIndex('chat_reads', ['user_id'], { name: 'chat_reads_user_idx' });
    await queryInterface.addConstraint('chat_reads', {
      fields: ['chat_id', 'user_id'],
      type: 'unique',
      name: 'chat_reads_unique'
    });

    // Pinned messages (per chat)
    await queryInterface.createTable('chat_pins', {
      chat_pin_id: { type: DataTypes.UUID, primaryKey: true, allowNull: false, defaultValue: DataTypes.UUIDV4 },
      chat_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'chats', key: 'chat_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      message_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'messages', key: 'message_id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE'
      },
      pinned_by: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'user_id' },
        onDelete: 'RESTRICT',
        onUpdate: 'CASCADE'
      },
      pinned_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
    });

    await queryInterface.addIndex('chat_pins', ['chat_id', 'pinned_at'], { name: 'chat_pins_chat_pinned_at_idx' });
    await queryInterface.addIndex('chat_pins', ['message_id'], { name: 'chat_pins_message_idx' });
    await queryInterface.addConstraint('chat_pins', {
      fields: ['chat_id', 'message_id'],
      type: 'unique',
      name: 'chat_pins_unique'
    });

    // Message search: full-text on message text (ignoring soft-deleted)
    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS messages_text_fts_idx
      ON messages
      USING GIN (to_tsvector('simple', coalesce(text, '')))
      WHERE deleted_at IS NULL;
    `);
    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS attachments_original_name_idx
      ON attachments (original_name);
    `);
  },

  async down({ context: queryInterface }) {
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS attachments_original_name_idx;');
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS messages_text_fts_idx;');

    await queryInterface.dropTable('chat_pins');
    await queryInterface.dropTable('chat_reads');
    await queryInterface.dropTable('message_reactions');

    await queryInterface.removeIndex('messages', 'messages_chat_deleted_at_idx');
    await queryInterface.removeIndex('messages', 'messages_chat_reply_to_idx');

    await queryInterface.removeConstraint('messages', 'messages_deleted_by_fk');
    await queryInterface.removeConstraint('messages', 'messages_reply_to_message_fk');

    await queryInterface.removeColumn('messages', 'deleted_by');
    await queryInterface.removeColumn('messages', 'deleted_at');
    await queryInterface.removeColumn('messages', 'edited_at');
    await queryInterface.removeColumn('messages', 'reply_to_message_id');
  }
};

