import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDB(uri = env.mongoUri) {
  mongoose.set('strictQuery', true);
  const useMemory = process.env.USE_MEMORY_DB === 'true';

  if (!useMemory) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log(`🍃 MongoDB connected → ${mongoose.connection.name}`);
      return { connection: mongoose.connection, isMemory: false };
    } catch (err) {
      const isLocal = /^mongodb:\/\/(127\.0\.0\.1|localhost)/i.test(uri);
      if (env.isProd || !isLocal) throw err;
      console.warn('⚠️  Local MongoDB not reachable on 127.0.0.1:27017 — checking for in-memory MongoDB fallback...');
    }
  }

  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    await mongoose.connect(memoryServer.getUri('reloop_campus'));
    console.log('🧪 In-memory MongoDB started → reloop_campus (data resets on restart)');
    return { connection: mongoose.connection, isMemory: true };
  } catch (memErr) {
    if (memErr.code === 'ERR_MODULE_NOT_FOUND') {
      throw new Error(
        'MongoDB is not running on 127.0.0.1:27017.\n' +
          'Fix with any ONE of these:\n' +
          '  1. Zero-install dev DB:  npm install -D mongodb-memory-server  (then rerun npm run dev)\n' +
          '  2. Cloud DB (Atlas):     Set MONGO_URI in server/.env\n' +
          '  3. Local MongoDB:        Start MongoDB Community Server on port 27017',
      );
    }
    throw memErr;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
