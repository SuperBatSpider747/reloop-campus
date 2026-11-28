import { ROLES } from '../config/constants.js';

export const send = (res, data, status = 200, meta) =>
  res.status(status).json({ ok: true, data, ...(meta ? { meta } : {}) });

export const pageMeta = (page, limit, total) => ({ page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
export const skipFor = (page, limit) => (page - 1) * limit;
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const isStaff = (user) => Boolean(user) && [ROLES.INCHARGE, ROLES.ADMIN].includes(user.role);
export const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a._id ?? a) === String(b._id ?? b);
