import rateLimit from 'express-rate-limit';

const message = (text) => ({ ok: false, error: { message: text } });

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Slow down, speedrunner 🐢 — too many requests'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many login attempts — take a breather and try again in a bit'),
});
