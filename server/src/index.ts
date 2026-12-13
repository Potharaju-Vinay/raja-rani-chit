import { createAppServer } from './app';
import { loadConfig } from './config';
import { log } from './logger';

async function main() {
  const config = loadConfig();
  const instance = await createAppServer(config);

  instance.httpServer.listen(config.PORT, () => {
    log('info', 'server_listening', {
      port: config.PORT,
      env: config.NODE_ENV,
      redisEnabled: Boolean(config.REDIS_URL),
    });
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log('info', 'server_shutting_down', { signal });
    try {
      await instance.close();
      log('info', 'server_shutdown_complete');
      process.exit(0);
    } catch (err) {
      log('error', 'server_shutdown_error', { err });
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  log('error', 'server_fatal_error', { err });
  process.exit(1);
});
