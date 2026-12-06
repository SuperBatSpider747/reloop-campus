import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { getSettings } from './services/settings.service.js';
import { ensureCommunityDefaults } from './seed/ensureDefaults.js';

async function start() {
  const { isMemory } = await connectDB();
  if (isMemory) {
    const { seedDatabase } = await import('./seed/seed.js');
    await seedDatabase();
  }
  await Promise.all([ensureCommunityDefaults(), getSettings()]);

  const host = env.isProd ? '0.0.0.0' : '0.0.0.0';
  const server = app.listen(env.port, host, () => {
    console.log(`♻️  ReLoop Campus API live → http://localhost:${env.port}/api/health (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received — shutting down cleanly...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error(`💥 Startup failed:\n${err.message || err}`);
  process.exit(1);
});
