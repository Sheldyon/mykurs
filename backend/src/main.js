const http = require('http');

const { config } = require('./config');
const { createApp } = require('./app');
const { migrateUp } = require('./db/migrate');
const { sequelize } = require('./db/sequelize');
const { initWs } = require('./ws');

async function bootstrap() {
  await sequelize.authenticate();
  await migrateUp();

  const app = createApp();
  const server = http.createServer(app);
  initWs(server);

  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`Backend listening on :${config.port}`);
  });
}

bootstrap().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});

