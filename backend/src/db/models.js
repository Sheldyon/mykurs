const { DataTypes } = require('sequelize');
const { sequelize } = require('./sequelize');

const User = sequelize.define(
  'User',
  {
    user_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    name: { type: DataTypes.STRING(200), allowNull: false },
    first_name: { type: DataTypes.STRING(100), allowNull: true },
    last_name: { type: DataTypes.STRING(100), allowNull: true },
    middle_name: { type: DataTypes.STRING(100), allowNull: true },
    phone: { type: DataTypes.STRING(30), allowNull: true },
    position: { type: DataTypes.STRING(150), allowNull: true },
    courses: { type: DataTypes.TEXT, allowNull: true },
    avatar_url: { type: DataTypes.TEXT, allowNull: true },
    email: { type: DataTypes.STRING(320), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(200), allowNull: false },
    role: { type: DataTypes.ENUM('applicant', 'instructor'), allowNull: false },
    blocked_at: { type: DataTypes.DATE, allowNull: true },
    blocked_reason: { type: DataTypes.STRING(500), allowNull: true },
    blocked_by: { type: DataTypes.UUID, allowNull: true },
    ct_subject_1: { type: DataTypes.STRING(100), allowNull: true },
    ct_subject_2: { type: DataTypes.STRING(100), allowNull: true },
    ct_subject_3: { type: DataTypes.STRING(100), allowNull: true },
    ct_score_1: { type: DataTypes.INTEGER, allowNull: true },
    ct_score_2: { type: DataTypes.INTEGER, allowNull: true },
    ct_score_3: { type: DataTypes.INTEGER, allowNull: true },
    ct_total_score: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    gpa: { type: DataTypes.DECIMAL(5, 2), allowNull: true }
  },
  { tableName: 'users', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const Chat = sequelize.define(
  'Chat',
  {
    chat_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    applicant_id: { type: DataTypes.UUID, allowNull: false },
    assistant_id: { type: DataTypes.UUID, allowNull: false },
    last_message_at: { type: DataTypes.DATE, allowNull: true }
  },
  { tableName: 'chats', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const Message = sequelize.define(
  'Message',
  {
    message_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    chat_id: { type: DataTypes.UUID, allowNull: false },
    sender_id: { type: DataTypes.UUID, allowNull: false },
    text: { type: DataTypes.TEXT, allowNull: true },
    audio_url: { type: DataTypes.TEXT, allowNull: true },
    message_type: { type: DataTypes.ENUM('text', 'audio', 'file'), allowNull: false },
    reply_to_message_id: { type: DataTypes.UUID, allowNull: true },
    edited_at: { type: DataTypes.DATE, allowNull: true },
    deleted_at: { type: DataTypes.DATE, allowNull: true },
    deleted_by: { type: DataTypes.UUID, allowNull: true }
  },
  { tableName: 'messages', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const Template = sequelize.define(
  'Template',
  {
    template_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    assistant_id: { type: DataTypes.UUID, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    content: { type: DataTypes.TEXT, allowNull: false },
    keywords: { type: DataTypes.ARRAY(DataTypes.STRING(50)), allowNull: false, defaultValue: [] }
  },
  {
    tableName: 'templates',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

const UserNote = sequelize.define(
  'UserNote',
  {
    note_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    assistant_id: { type: DataTypes.UUID, allowNull: false },
    updated_by: { type: DataTypes.UUID, allowNull: false },
    note_text: { type: DataTypes.TEXT, allowNull: false }
  },
  {
    tableName: 'user_notes',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

const Attachment = sequelize.define(
  'Attachment',
  {
    attachment_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    message_id: { type: DataTypes.UUID, allowNull: false },
    file_url: { type: DataTypes.TEXT, allowNull: false },
    file_type: { type: DataTypes.STRING(100), allowNull: false },
    original_name: { type: DataTypes.STRING(255), allowNull: true }
  },
  { tableName: 'attachments', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const RefreshToken = sequelize.define(
  'RefreshToken',
  {
    refresh_token_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false },
    token_hash: { type: DataTypes.STRING(200), allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked_at: { type: DataTypes.DATE, allowNull: true }
  },
  { tableName: 'refresh_tokens', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const MessageReaction = sequelize.define(
  'MessageReaction',
  {
    reaction_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    message_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    emoji: { type: DataTypes.STRING(32), allowNull: false }
  },
  { tableName: 'message_reactions', underscored: true, timestamps: true, createdAt: 'created_at', updatedAt: false }
);

const ChatRead = sequelize.define(
  'ChatRead',
  {
    chat_read_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    chat_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    last_read_at: { type: DataTypes.DATE, allowNull: false }
  },
  {
    tableName: 'chat_reads',
    underscored: true,
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
);

const ChatPin = sequelize.define(
  'ChatPin',
  {
    chat_pin_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    chat_id: { type: DataTypes.UUID, allowNull: false },
    message_id: { type: DataTypes.UUID, allowNull: false },
    pinned_by: { type: DataTypes.UUID, allowNull: false }
  },
  { tableName: 'chat_pins', underscored: true, timestamps: true, createdAt: 'pinned_at', updatedAt: false }
);

// Associations
User.hasMany(Chat, { foreignKey: 'applicant_id', as: 'applicant_chats' });
User.hasMany(Chat, { foreignKey: 'assistant_id', as: 'assistant_chats' });
Chat.belongsTo(User, { foreignKey: 'applicant_id', as: 'applicant' });
Chat.belongsTo(User, { foreignKey: 'assistant_id', as: 'assistant' });

Chat.hasMany(Message, { foreignKey: 'chat_id', as: 'messages' });
Message.belongsTo(Chat, { foreignKey: 'chat_id', as: 'chat' });
Message.belongsTo(User, { foreignKey: 'sender_id', as: 'sender' });
Message.belongsTo(Message, { foreignKey: 'reply_to_message_id', as: 'reply_to' });
Message.hasMany(Message, { foreignKey: 'reply_to_message_id', as: 'replies' });
Message.belongsTo(User, { foreignKey: 'deleted_by', as: 'deleted_by_user' });

User.hasMany(Template, { foreignKey: 'assistant_id', as: 'templates' });
Template.belongsTo(User, { foreignKey: 'assistant_id', as: 'assistant' });

User.hasMany(UserNote, { foreignKey: 'user_id', as: 'notes_about_user' });
UserNote.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
UserNote.belongsTo(User, { foreignKey: 'assistant_id', as: 'assistant' });
UserNote.belongsTo(User, { foreignKey: 'assistant_id', as: 'created_by' });
UserNote.belongsTo(User, { foreignKey: 'updated_by', as: 'updated_by_user' });

Message.hasMany(Attachment, { foreignKey: 'message_id', as: 'attachments' });
Attachment.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });

Message.hasMany(MessageReaction, { foreignKey: 'message_id', as: 'reactions' });
MessageReaction.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });
User.hasMany(MessageReaction, { foreignKey: 'user_id', as: 'message_reactions' });
MessageReaction.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Chat.hasMany(ChatRead, { foreignKey: 'chat_id', as: 'reads' });
ChatRead.belongsTo(Chat, { foreignKey: 'chat_id', as: 'chat' });
User.hasMany(ChatRead, { foreignKey: 'user_id', as: 'chat_reads' });
ChatRead.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Chat.hasMany(ChatPin, { foreignKey: 'chat_id', as: 'pins' });
ChatPin.belongsTo(Chat, { foreignKey: 'chat_id', as: 'chat' });
Message.hasMany(ChatPin, { foreignKey: 'message_id', as: 'pins' });
ChatPin.belongsTo(Message, { foreignKey: 'message_id', as: 'message' });
User.hasMany(ChatPin, { foreignKey: 'pinned_by', as: 'chat_pins' });
ChatPin.belongsTo(User, { foreignKey: 'pinned_by', as: 'pinned_by_user' });

User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refresh_tokens' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Chat,
  Message,
  Template,
  UserNote,
  Attachment,
  RefreshToken,
  MessageReaction,
  ChatRead,
  ChatPin
};

