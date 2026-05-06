const express = require('express');
const multer = require('multer');
const { z } = require('zod');

const { Chat, Message, Attachment } = require('../../db/models');
const { requireAuth } = require('../../middlewares/auth');
const { requireNotBlocked } = require('../../middlewares/blocking');
const { validate } = require('../../utils/validate');
const { makeObjectKey, putBuffer, publicFileUrl, statObject, getObjectStream, getPartialObjectStream } = require('../../storage/minio');
const { emitMessageUpdated } = require('../../ws');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

const router = express.Router();

function normalizeOriginalName(rawName) {
  const s = String(rawName || '').trim();
  if (!s) return '';
  // Multer/Busboy can decode multipart filenames as latin1 in some environments,
  // which turns UTF-8 Cyrillic into "ÐŸÑ€..." garbage. Heuristic: prefer latin1->utf8
  // when it produces more readable (non-ASCII) output.
  try {
    const utf8 = Buffer.from(s, 'latin1').toString('utf8');
    const looksGarbled = /[ÐÑ]/.test(s);
    const utf8HasReplacement = /\uFFFD/.test(utf8);
    if (looksGarbled && !utf8HasReplacement) return utf8;
    return s;
  } catch {
    return s;
  }
}

function getKeyFromPublicUrl(fileUrl) {
  const raw = String(fileUrl || '');
  return raw.startsWith('/files/') ? raw.slice('/files/'.length) : raw;
}

function parseRange(rangeHeader, size) {
  // "bytes=start-end"
  if (!rangeHeader) return null;
  const m = /^bytes=(\d+)-(\d+)?$/.exec(rangeHeader);
  if (!m) return null;
  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : size - 1;
  if (Number.isNaN(start) || Number.isNaN(end) || start > end) return null;
  if (start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

router.post(
  '/messages/:messageId/attachments',
  requireAuth,
  requireNotBlocked,
  validate(z.object({ params: z.object({ messageId: z.string().uuid() }) })),
  upload.fields([
    { name: 'file', maxCount: 1 }, // backward-compatible
    { name: 'files', maxCount: 10 }
  ]),
  async (req, res) => {
    const { messageId } = req.validated.params;
    const message = await Message.findByPk(messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const canAccess =
      (req.user.role === 'applicant' && chat.applicant_id === req.user.sub) ||
      (req.user.role === 'instructor' && chat.assistant_id === req.user.sub);
    if (!canAccess) return res.status(403).json({ error: 'Forbidden' });

    const fromSingle = req.files?.file?.[0] ? [req.files.file[0]] : [];
    const fromMulti = Array.isArray(req.files?.files) ? req.files.files : [];
    const files = [...fromSingle, ...fromMulti];
    if (!files.length) return res.status(400).json({ error: 'file(s) is required' });

    const attachments = [];
    for (const file of files) {
      const originalName = normalizeOriginalName(file.originalname) || 'file';
      const key = makeObjectKey({ prefix: 'attachments', originalName });
      await putBuffer({ key, buffer: file.buffer, contentType: file.mimetype });
      const fileUrl = publicFileUrl(key);

      const attachment = await Attachment.create({
        message_id: message.message_id,
        file_url: fileUrl,
        file_type: file.mimetype || 'application/octet-stream',
        original_name: originalName || null
      });
      attachments.push(attachment);
    }

    const updatedMessage = await Message.findByPk(message.message_id, {
      include: [{ model: Attachment, as: 'attachments' }]
    });
    emitMessageUpdated(message.chat_id, updatedMessage);

    return res.status(201).json({ attachments });
  }
);

router.get(
  '/attachments/:attachmentId/download',
  requireAuth,
  validate(z.object({ params: z.object({ attachmentId: z.string().uuid() }) })),
  async (req, res) => {
    const { attachmentId } = req.validated.params;
    const attachment = await Attachment.findByPk(attachmentId);
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

    const message = await Message.findByPk(attachment.message_id);
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const canAccess =
      (req.user.role === 'applicant' && chat.applicant_id === req.user.sub) ||
      (req.user.role === 'instructor' && chat.assistant_id === req.user.sub);
    if (!canAccess) return res.status(403).json({ error: 'Forbidden' });

    const key = getKeyFromPublicUrl(attachment.file_url);
    const st = await statObject({ key });
    const size = Number(st.size || 0);
    const contentType = attachment.file_type || st.metaData?.['content-type'] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(size));
    const filename = attachment.original_name || null;
    if (filename) {
      const encoded = encodeURIComponent(filename);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encoded}`);
    } else {
      res.setHeader('Content-Disposition', 'attachment');
    }

    const stream = await getObjectStream({ key });
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  }
);

router.get(
  '/messages/:messageId/audio',
  requireAuth,
  validate(z.object({ params: z.object({ messageId: z.string().uuid() }) })),
  async (req, res) => {
    const { messageId } = req.validated.params;
    const message = await Message.findByPk(messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.message_type !== 'audio' || !message.audio_url) return res.status(400).json({ error: 'Message is not audio' });

    const chat = await Chat.findByPk(message.chat_id);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const canAccess =
      (req.user.role === 'applicant' && chat.applicant_id === req.user.sub) ||
      (req.user.role === 'instructor' && chat.assistant_id === req.user.sub);
    if (!canAccess) return res.status(403).json({ error: 'Forbidden' });

    const key = getKeyFromPublicUrl(message.audio_url);
    const st = await statObject({ key });
    const size = Number(st.size || 0);
    const contentType = st.metaData?.['content-type'] || 'audio/webm';

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', contentType);

    const range = parseRange(req.headers.range, size);
    if (!range) {
      res.setHeader('Content-Length', String(size));
      const stream = await getObjectStream({ key });
      stream.on('error', () => res.destroy());
      return stream.pipe(res);
    }

    const { start, end } = range;
    const length = end - start + 1;
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', String(length));

    const stream = await getPartialObjectStream({ key, offset: start, length });
    stream.on('error', () => res.destroy());
    return stream.pipe(res);
  }
);

router.post(
  '/chats/:chatId/audio',
  requireAuth,
  requireNotBlocked,
  validate(z.object({ params: z.object({ chatId: z.string().uuid() }) })),
  upload.single('audio'),
  async (req, res) => {
    const { chatId } = req.validated.params;
    const chat = await Chat.findByPk(chatId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });

    const canAccess =
      (req.user.role === 'applicant' && chat.applicant_id === req.user.sub) ||
      (req.user.role === 'instructor' && chat.assistant_id === req.user.sub);
    if (!canAccess) return res.status(403).json({ error: 'Forbidden' });

    const file = req.file;
    if (!file) return res.status(400).json({ error: 'audio is required' });

    const key = makeObjectKey({ prefix: 'audio', originalName: file.originalname || 'voice.webm' });
    await putBuffer({ key, buffer: file.buffer, contentType: file.mimetype });

    return res.status(201).json({ audioUrl: publicFileUrl(key) });
  }
);

module.exports = { attachmentsRouter: router };

