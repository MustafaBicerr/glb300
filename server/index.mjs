import { createApp } from './app.mjs';
import { loadConfig } from './config.mjs';

const config = loadConfig();
const { server } = createApp(config);
server.listen(config.port, config.host, () => {
  console.log(`CyberSafe Seniors listening on http://${config.host}:${config.port} (data: ${config.dataDir})`);
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
