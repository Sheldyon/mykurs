const express = require('express');
const { z } = require('zod');
const { Op, QueryTypes } = require('sequelize');

const { sequelize, Chat, Message, Attachment, User, MessageReaction, ChatRead, ChatPin } = require('../../db/models');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const { requireNotBlocked } = require('../../middlewares/blocking');
const { validate } = require('../../utils/validate');

const router = express.Router();

function canAccessChat({ chat, user }) {
  return (
    (user.role === 'applicant' && chat.applicant_id === user.sub) ||
    (user.role === 'instructor' && chat.assistant_id === user.sub)
  );
}

function messageInclude() {
  return [
    { model: Attachment, as: 'attachments' },
    {
      model: Message,
      as: 'reply_to',
      attributes: [
        'message_id',
        'chat_id',
        'sender_id',
        'text',
        'audio_url',
        'message_type',
        'created_at',
        'deleted_at'
      ],
      include: [{ model: Attachment, as: 'attachments' }]
    },
    {
      model: MessageReaction,
      as: 'reactions',
      attributes: ['reaction_id', 'emoji', 'created_at', 'user_id'],
      include: [{ model: User, as: 'user', attributes: ['user_id', 'name', 'avatar_url'] }]
    }
  ];
}

router.post(
  '/',
  requireAuth,
  requireRole('applicant'),
  requireNotBlocked,
  validate(z.object({ body: z.object({ assistantId: z.string().uuid() }) })),
  async (req, res) => {
    const applicantId = req.user.sub;
    const { assistantId } = req.validated.body;

    // Ensure assistant exists and is instructor
    const assistant = await User.findByPk(assistantId, { attributes: ['user_id', 'role'] });
    if (!assistant || assistant.role !== 'instructor') return res.status(400).json({ error: 'Invalid assistantId' });

    const [chat] = await Chat.findOrCreate({
      where: { applicant_id: applicantId, assistant_id: assistantId },
      defaults: { applicant_id: applicantId, assistant_id: assistantId }
    });

    return res.status(201).json({ chat });
  }
);

router.get('/', requireAuth, async (req, res) => {
  const where =
    req.user.role === 'applicant'
      ? { applicant_id: req.user.sub }
      : req.user.role === 'instructor'
        ? { assistant_id: req.user.sub }
        : {};

  const chats = await Chat.findAll({
    where,
    include: [
      { model: User, as: 'applicant', attributes: ['user_id', 'name', 'email', 'avatar_url'] },
      { model: User, as: 'assistant', attributes: ['user_id', 'name', 'email', 'avatar_url'] }
    ],
    order: [['last_message_at', 'DESC NULLS LAST'], ['created_at', 'DESC']]
  });

  return res.json({ chats });
});

router.get(
  '/:chatId/messages',
  requireAuth,
  validate(
    z.object({
      params: z.object({ chatId: z.string().uuid() }),
      query: z.object({
        limit: z.coerce.number().int().min(1).max(100).optional(),
        before: z.string().datetime().optional()
      })
    })
  ),
  async (req, res) => {
    const { chatId } = req.validated.params;
    const limit = req.validated.query.limit ?? 50;
    const before = req.validated.query.before ? new Date(req.validated.query.before) : null;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const where = { chat_id: chatId };
    if (before) where.created_at = { [Op.lt]: before };

    const messages = await Message.findAll({
      where,
      include: messageInclude(),
      order: [['created_at', 'DESC']],
      limit
    });

    return res.json({ messages: messages.reverse() });
  }
);

router.post(
  '/:chatId/read',
  requireAuth,
  validate(z.object({ params: z.object({ chatId: z.string().uuid() }) })),
  async (req, res) => {
    const { chatId } = req.validated.params;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const now = new Date();
    const existing = await ChatRead.findOne({ where: { chat_id: chatId, user_id: req.user.sub } });
    if (existing) {
      existing.last_read_at = now;
      await existing.save();
      return res.json({ read: existing });
    }

    const created = await ChatRead.create({ chat_id: chatId, user_id: req.user.sub, last_read_at: now });
    return res.json({ read: created });
  }
);

router.get(
  '/:chatId/read',
  requireAuth,
  validate(z.object({ params: z.object({ chatId: z.string().uuid() }) })),
  async (req, res) => {
    const { chatId } = req.validated.params;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const reads = await ChatRead.findAll({
      where: { chat_id: chatId },
      include: [{ model: User, as: 'user', attributes: ['user_id', 'name', 'avatar_url'] }]
    });
    return res.json({ reads });
  }
);

router.get(
  '/:chatId/pins',
  requireAuth,
  validate(z.object({ params: z.object({ chatId: z.string().uuid() }) })),
  async (req, res) => {
    const { chatId } = req.validated.params;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const pins = await ChatPin.findAll({
      where: { chat_id: chatId },
      include: [
        {
          model: Message,
          as: 'message',
          include: messageInclude()
        },
        { model: User, as: 'pinned_by_user', attributes: ['user_id', 'name', 'avatar_url'] }
      ],
      order: [['pinned_at', 'DESC']]
    });

    return res.json({ pins });
  }
);

router.post(
  '/:chatId/pins',
  requireAuth,
  requireNotBlocked,
  validate(z.object({ params: z.object({ chatId: z.string().uuid() }), body: z.object({ messageId: z.string().uuid() }) })),
  async (req, res) => {
    const { chatId } = req.validated.params;
    const { messageId } = req.validated.body;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const message = await Message.findByPk(messageId, { attributes: ['message_id', 'chat_id'] });
    if (!message || message.chat_id !== chatId) return res.status(400).json({ error: 'Invalid messageId' });

    const [pin] = await ChatPin.findOrCreate({
      where: { chat_id: chatId, message_id: messageId },
      defaults: { chat_id: chatId, message_id: messageId, pinned_by: req.user.sub }
    });

    return res.status(201).json({ pin });
  }
);

router.delete(
  '/:chatId/pins/:messageId',
  requireAuth,
  requireNotBlocked,
  validate(z.object({ params: z.object({ chatId: z.string().uuid(), messageId: z.string().uuid() }) })),
  async (req, res) => {
    const { chatId, messageId } = req.validated.params;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    await ChatPin.destroy({ where: { chat_id: chatId, message_id: messageId } });
    return res.status(204).end();
  }
);

router.get(
  '/:chatId/search',
  requireAuth,
  validate(
    z.object({
      params: z.object({ chatId: z.string().uuid() }),
      query: z.object({
        q: z.string().min(1).max(200),
        limit: z.coerce.number().int().min(1).max(100).optional()
      })
    })
  ),
  async (req, res) => {
    const { chatId } = req.validated.params;
    const q = req.validated.query.q.trim();
    const limit = req.validated.query.limit ?? 50;
    const like = `%${q}%`;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const ids = await sequelize.query(
      `
      SELECT m.message_id
      FROM messages m
      WHERE m.chat_id = :chatId
        AND m.deleted_at IS NULL
        AND (
          to_tsvector('simple', coalesce(m.text, '')) @@ plainto_tsquery('simple', :q)
          OR EXISTS (
            SELECT 1
            FROM attachments a
            WHERE a.message_id = m.message_id
              AND a.original_name ILIKE :like
          )
        )
      ORDER BY m.created_at ASC
      LIMIT :limit;
      `,
      { replacements: { chatId, q, like, limit }, type: QueryTypes.SELECT }
    );

    const messageIds = ids.map((r) => r.message_id);
    if (!messageIds.length) return res.json({ messages: [] });

    const messages = await Message.findAll({
      where: { message_id: { [Op.in]: messageIds } },
      include: messageInclude(),
      order: [['created_at', 'ASC']]
    });

    return res.json({ messages });
  }
);

module.exports = { chatsRouter: router };

