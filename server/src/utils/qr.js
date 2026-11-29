import crypto from 'node:crypto';
import { env } from '../config/env.js';

/** Generate a human-friendly 6-char check-in code (no ambiguous 0/O/1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCheckInCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  }
  return `RLP-${code}`;
}

/** Deterministic HMAC-signed QR payload proving a specific student registered for a specific cleanup. */
export function buildQrPayload(reportId, userId, checkInCode) {
  const raw = `${String(reportId)}:${String(userId)}:${checkInCode}`;
  const sig = crypto.createHmac('sha256', env.ledgerSecret).update(raw).digest('hex').slice(0, 12).toUpperCase();
  return `RELOOP|${String(reportId)}|${checkInCode}|${sig}`;
}

export function verifyQrPayload(payload, reportId, userId, checkInCode) {
  if (!payload || !checkInCode) return false;
  const trimmed = String(payload).trim().toUpperCase();
  if (trimmed === checkInCode.toUpperCase()) return true;
  return trimmed === buildQrPayload(reportId, userId, checkInCode).toUpperCase();
}
