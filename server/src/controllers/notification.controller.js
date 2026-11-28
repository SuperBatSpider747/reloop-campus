import Notification from '../models/Notification.js';
import { send, pageMeta, skipFor } from '../utils/http.js';
import { AppError } from '../utils/AppError.js';

export async function list(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const filter = { user: req.user._id, ...(req.query.unread === 'true' ? { read: false } : {}) };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skipFor(page, limit)).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  send(res, items, 200, { ...pageMeta(page, limit, total), unread });
}

export async function markRead(req, res) {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: { read: true } }, { new: true });
  if (!n) throw new AppError('Notification not found', 404);
  send(res, n);
}

export async function markAllRead(req, res) {
  const r = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  send(res, { updated: r.modifiedCount });
}
