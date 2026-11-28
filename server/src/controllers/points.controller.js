import mongoose from 'mongoose';
import User from '../models/User.js';
import PointTransaction from '../models/PointTransaction.js';
import { IMPACT_TX_TYPES } from '../config/constants.js';
import { send, pageMeta, skipFor } from '../utils/http.js';
import { weekKey, daysLeftInWeek } from '../utils/time.js';
import { getSettings, isDoublePointsActive } from '../services/settings.service.js';
import { isComboActive } from '../services/ledger.service.js';

export async function myLedger(req, res) {
  const { page, limit, type } = req.query;
  const filter = { user: req.user._id, ...(type ? { type } : {}) };
  const [items, total] = await Promise.all([
    PointTransaction.find(filter).select('-hash -user').sort({ seq: -1 }).skip(skipFor(page, limit)).limit(limit).lean(),
    PointTransaction.countDocuments(filter),
  ]);
  send(res, items, 200, pageMeta(page, limit, total));
}

export async function summary(req, res) {
  const s = await getSettings();
  const user = await User.findById(req.user._id).select('cpBalance acpEligibleCp lifetimeCp acpEarned streak combo').lean();
  const wk = weekKey();
  const [week] = await PointTransaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(req.user._id)), weekKey: wk, type: { $in: IMPACT_TX_TYPES }, amount: { $gt: 0 } } },
    { $group: { _id: null, earned: { $sum: '$amount' }, actions: { $sum: 1 } } },
  ]);
  send(res, {
    cpBalance: user.cpBalance,
    acpEligibleCp: Math.min(user.acpEligibleCp, user.cpBalance),
    lifetimeCp: user.lifetimeCp,
    acpEarned: user.acpEarned,
    streak: user.streak,
    thisWeek: { weekKey: wk, earned: week?.earned ?? 0, actions: week?.actions ?? 0 },
    activeBoosts: [
      ...(isDoublePointsActive(s) ? [{ key: 'double_points', label: 'Campus Double-Points', factor: s.cp.doublePointMultiplier, until: s.events.doublePointsUntil }] : []),
      ...(isComboActive(user) ? [{ key: 'combo', label: 'Circular Combo boost', factor: 1 + s.cp.comboBonusPct / 100 }] : []),
      ...(s.cp.globalMultiplier !== 1 ? [{ key: 'global', label: 'Campus multiplier', factor: s.cp.globalMultiplier }] : []),
    ],
  });
}

export async function comboStatus(req, res) {
  const s = await getSettings();
  const user = await User.findById(req.user._id).select('combo').lean();
  const wk = weekKey();
  const c = user.combo?.weekKey === wk ? user.combo : { cleanup: false, listing: false, charity: false, completedAt: null };
  const steps = [
    { key: 'cleanup', label: 'Join a verified cleanup', done: Boolean(c.cleanup) },
    { key: 'listing', label: 'List an item in the Recycle Store', done: Boolean(c.listing) },
    { key: 'charity', label: 'Get a charity drop verified', done: Boolean(c.charity) },
  ];
  send(res, {
    weekKey: wk,
    steps,
    doneCount: steps.filter((x) => x.done).length,
    completed: Boolean(c.completedAt),
    completedAt: c.completedAt ?? null,
    bonusPct: s.cp.comboBonusPct,
    daysLeft: daysLeftInWeek(),
  });
}
