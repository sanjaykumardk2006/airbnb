import { createApp } from './app.js';
import { config } from './config.js';

const { server } = createApp();

server.listen(config.port, config.host, () => {
  console.log(`Airbnb India API running on http://${config.host}:${config.port}`);
});
