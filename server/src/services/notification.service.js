import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { ROLES } from '../config/constants.js';

/** Fire-and-forget safe: notification failures never break the main flow. */
export async function notify(userIds, payload) {
  try {
    const ids = [...new Set((userIds || []).filter(Boolean).map(String))];
    if (!ids.length) return;
    await Notification.insertMany(ids.map((user) => ({ user, ...payload })), { ordered: false });
  } catch (err) {
    console.warn('⚠️ notify failed:', err.message);
  }
}

export async function notifyRole(role, payload, { branch, excludeIds = [] } = {}) {
  const filter = { role, isActive: true };
  if (branch) filter.branch = branch;
  if (excludeIds.length) filter._id = { $nin: excludeIds };
  const users = await User.find(filter).select('_id').lean();
  await notify(users.map((u) => u._id), payload);
}

export async function notifyIncharges(branches, payload) {
  const list = [...new Set((branches || []).filter(Boolean))];
  if (!list.length) return;
  const users = await User.find({ role: ROLES.INCHARGE, branch: { $in: list }, isActive: true }).select('_id').lean();
  await notify(users.map((u) => u._id), payload);
}
