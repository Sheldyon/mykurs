const express = require('express');
const { z } = require('zod');

const { Op } = require('sequelize');
const { Chat, Message, Attachment, MessageReaction, User } = require('../../db/models');
const { requireAuth } = require('../../middlewares/auth');
const { requireNotBlocked } = require('../../middlewares/blocking');
const { validate } = require('../../utils/validate');
const { emitNewMessage, emitMessageUpdated } = require('../../ws');

const router = express.Router();

function canAccessChat({ chat, user }) {
  return (
    (user.role === 'applicant' && chat.applicant_id === user.sub) ||
    (user.role === 'instructor' && chat.assistant_id === user.sub)
  );
}

function isEditableWithin24h(message) {
  const createdAt = message?.created_at ? new Date(message.created_at) : null;
  if (!createdAt || Number.isNaN(createdAt.getTime())) return false;
  const ageMs = Date.now() - createdAt.getTime();
  return ageMs <= 24 * 60 * 60 * 1000;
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
  '/chats/:chatId/messages',
  requireAuth,
  requireNotBlocked,
  validate(
    z.object({
      params: z.object({ chatId: z.string().uuid() }),
      body: z
        .object({
          messageType: z.enum(['text', 'audio', 'file']),
          text: z.string().max(5000).optional(),
          audioUrl: z.string().max(4000).optional(),
          allowEmptyText: z.boolean().optional(),
          replyToMessageId: z.string().uuid().optional()
        })
        .refine(
          (b) =>
            b.messageType === 'text'
              ? b.allowEmptyText
                ? true
                : typeof b.text === 'string' && b.text.trim().length > 0
              : true,
          { message: 'text is required for text message', path: ['text'] }
        )
        .refine((b) => (b.messageType === 'audio' ? typeof b.audioUrl === 'string' : true), {
          message: 'audioUrl is required for audio message',
          path: ['audioUrl']
        })
    })
  ),
  async (req, res) => {
    const { chatId } = req.validated.params;
    const { messageType, text, audioUrl, replyToMessageId } = req.validated.body;

    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    if (replyToMessageId) {
      const replyTo = await Message.findByPk(replyToMessageId, { attributes: ['message_id', 'chat_id'] });
      if (!replyTo || replyTo.chat_id !== chatId) return res.status(400).json({ error: 'Invalid replyToMessageId' });
    }

    const message = await Message.create({
      chat_id: chatId,
      sender_id: req.user.sub,
      text: messageType === 'text' ? (typeof text === 'string' && text.trim() ? text : null) : null,
      audio_url: messageType === 'audio' ? audioUrl : null,
      message_type: messageType,
      reply_to_message_id: replyToMessageId ?? null
    });

    chat.last_message_at = new Date();
    await chat.save();

    const fullMessage = await Message.findByPk(message.message_id, { include: messageInclude() });

    emitNewMessage(chatId, fullMessage);
    return res.status(201).json({ message: fullMessage });
  }
);

router.patch(
  '/messages/:messageId',
  requireAuth,
  requireNotBlocked,
  validate(
    z.object({
      params: z.object({ messageId: z.string().uuid() }),
      body: z.object({ text: z.string().max(5000) })
    })
  ),
  async (req, res) => {
    const { messageId } = req.validated.params;
    const { text } = req.validated.body;

    const message = await Message.findByPk(messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.deleted_at) return res.status(400).json({ error: 'Message is deleted' });
    if (message.sender_id !== req.user.sub) return res.status(403).json({ error: 'Forbidden' });
    if (!isEditableWithin24h(message)) return res.status(400).json({ error: 'Edit window expired' });
    if (message.message_type !== 'text') return res.status(400).json({ error: 'Only text messages can be edited' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const nextText = String(text || '').trim();
    if (!nextText) return res.status(400).json({ error: 'text is required' });

    message.text = nextText;
    message.edited_at = new Date();
    await message.save();

    const fullMessage = await Message.findByPk(message.message_id, { include: messageInclude() });
    emitMessageUpdated(message.chat_id, fullMessage);
    return res.json({ message: fullMessage });
  }
);

router.delete(
  '/messages/:messageId',
  requireAuth,
  requireNotBlocked,
  validate(z.object({ params: z.object({ messageId: z.string().uuid() }) })),
  async (req, res) => {
    const { messageId } = req.validated.params;

    const message = await Message.findByPk(messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.deleted_at) return res.status(204).end();
    if (message.sender_id !== req.user.sub) return res.status(403).json({ error: 'Forbidden' });
    if (!isEditableWithin24h(message)) return res.status(400).json({ error: 'Delete window expired' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    message.deleted_at = new Date();
    message.deleted_by = req.user.sub;
    message.text = null;
    message.audio_url = null;
    await message.save();

    const fullMessage = await Message.findByPk(message.message_id, { include: messageInclude() });
    emitMessageUpdated(message.chat_id, fullMessage);
    return res.status(204).end();
  }
);

router.get(
  '/messages/:messageId/reactions',
  requireAuth,
  validate(z.object({ params: z.object({ messageId: z.string().uuid() }) })),
  async (req, res) => {
    const { messageId } = req.validated.params;

    const message = await Message.findByPk(messageId, { attributes: ['message_id', 'chat_id'] });
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const reactions = await MessageReaction.findAll({
      where: { message_id: messageId },
      include: [{ model: User, as: 'user', attributes: ['user_id', 'name', 'avatar_url'] }],
      order: [['created_at', 'ASC']]
    });
    return res.json({ reactions });
  }
);

router.post(
  '/messages/:messageId/reactions',
  requireAuth,
  requireNotBlocked,
  validate(
    z.object({
      params: z.object({ messageId: z.string().uuid() }),
      body: z.object({ emoji: z.string().min(1).max(32) })
    })
  ),
  async (req, res) => {
    const { messageId } = req.validated.params;
    const { emoji } = req.validated.body;

    const message = await Message.findByPk(messageId, { attributes: ['message_id', 'chat_id'] });
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (!canAccessChat({ chat, user: req.user })) return res.status(403).json({ error: 'Forbidden' });

    const existing = await MessageReaction.findOne({ where: { message_id: messageId, user_id: req.user.sub, emoji } });
    if (existing) {
      await existing.destroy();
    } else {
      await MessageReaction.create({ message_id: messageId, user_id: req.user.sub, emoji });
    }

    const fullMessage = await Message.findByPk(messageId, { include: messageInclude() });
    emitMessageUpdated(message.chat_id, fullMessage);
    return res.json({ message: fullMessage });
  }
);

module.exports = { messagesRouter: router };

