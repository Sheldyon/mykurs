require('express-async-errors');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { authRouter } = require('./modules/auth/router');
const { usersRouter } = require('./modules/users/router');
const { chatsRouter } = require('./modules/chats/router');
const { messagesRouter } = require('./modules/messages/router');
const { templatesRouter } = require('./modules/templates/router');
const { notesRouter } = require('./modules/notes/router');
const { attachmentsRouter } = require('./modules/attachments/router');
const { errorHandler } = require('./middlewares/errorHandler');
const { config } = require('./config');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.publicWebOrigin,
      credentials: true
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/chats', chatsRouter);
  app.use('/api', messagesRouter);
  app.use('/api', templatesRouter);
  app.use('/api', notesRouter);
  app.use('/api', attachmentsRouter);

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };

