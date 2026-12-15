import { createApp } from './app.js';
import { config } from './config.js';

const { server, db } = createApp();

async function start() {
  if (typeof db.ensureInitialized === 'function') {
    await db.ensureInitialized();
  }
  if (typeof db.ping === 'function') {
    await db.ping();
  }
  console.log(
    `Database connected (${db.storageMode}${
      db.storageMode === 'mongodb' ? `: ${db.dbName}` : ''
    })`
  );

  server.listen(config.port, config.host, () => {
    console.log(`Airbnb India API running on http://${config.host}:${config.port}`);
  });
}

async function shutdown() {
  await new Promise((resolve) => server.close(resolve));
  if (typeof db.close === 'function') {
    await db.close();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch((err) => {
  console.error('Failed to start Airbnb India backend:', err.message);
  process.exit(1);
});
