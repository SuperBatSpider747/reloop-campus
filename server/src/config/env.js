import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverRoot, '.env') });

const isProd = process.env.NODE_ENV === 'production';

function secret(key, devFallback) {
  const value = process.env[key];
  if (value) return value;
  if (isProd) throw new Error(`Missing required env var ${key}`);
  return devFallback;
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/reloop_campus',
  jwtSecret: secret('JWT_SECRET', 'dev-only-jwt-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  ledgerSecret: secret('LEDGER_SECRET', 'dev-only-ledger-secret-change-me'),
  clientOrigins: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()),
  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR || 'uploads'),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 5,
  campusEmailDomain: (process.env.CAMPUS_EMAIL_DOMAIN || '').trim().toLowerCase(),
  campusTz: process.env.CAMPUS_TZ || 'Asia/Kolkata',
  serverRoot,
});
