const { Server } = require('socket.io');
const { verifyAccessToken } = require('./utils/jwt');
const { config } = require('./config');
const { Chat, ChatRead } = require('./db/models');

let io;

function canAccessChat({ chat, user }) {
  return (
    (user.role === 'applicant' && chat.applicant_id === user.sub) ||
    (user.role === 'instructor' && chat.assistant_id === user.sub)
  );
}

function initWs(httpServer) {
  io = new Server(httpServer, {
    path: '/ws',
    cors: { origin: config.publicWebOrigin, credentials: true }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = verifyAccessToken(token);
      socket.user = payload;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('chat:join', (chatId) => {
      if (typeof chatId === 'string') socket.join(`chat:${chatId}`);
    });

    socket.on('chat:leave', (chatId) => {
      if (typeof chatId === 'string') socket.leave(`chat:${chatId}`);
    });

    socket.on('chat:typing', (payload) => {
      const chatId = typeof payload === 'string' ? payload : payload?.chatId;
      const isTyping = typeof payload === 'object' ? Boolean(payload?.isTyping) : true;
      if (typeof chatId !== 'string') return;
      io.to(`chat:${chatId}`).emit('chat:typing', { chatId, userId: socket.user.sub, isTyping });
    });

    socket.on('chat:read', async (payload) => {
      const chatId = typeof payload === 'string' ? payload : payload?.chatId;
      if (typeof chatId !== 'string') return;

      const chat = await Chat.findByPk(chatId);
      if (!chat) return;
      if (!canAccessChat({ chat, user: socket.user })) return;

      const now = new Date();
      const existing = await ChatRead.findOne({ where: { chat_id: chatId, user_id: socket.user.sub } });
      if (existing) {
        existing.last_read_at = now;
        await existing.save();
      } else {
        await ChatRead.create({ chat_id: chatId, user_id: socket.user.sub, last_read_at: now });
      }

      io.to(`chat:${chatId}`).emit('chat:read', { chatId, userId: socket.user.sub, lastReadAt: now.toISOString() });
    });
  });

  return io;
}

function emitNewMessage(chatId, message) {
  if (!io) return;
  io.to(`chat:${chatId}`).emit('message:new', message);
}

function emitMessageUpdated(chatId, message) {
  if (!io) return;
  io.to(`chat:${chatId}`).emit('message:updated', message);
}

module.exports = { initWs, emitNewMessage, emitMessageUpdated };

