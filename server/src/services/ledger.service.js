import User from '../models/User.js';
import PointTransaction from '../models/PointTransaction.js';
import { nextSeq } from '../models/Counter.js';
import { IMPACT_TX_TYPES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { weekKey, semesterKey } from '../utils/time.js';
import { getSettings, isDoublePointsActive } from './settings.service.js';

/** Low-level: append one signed row to the ledger. Caller is responsible for the balance change. */
export async function recordTx({ user, branch = null, type, amount, balanceAfter = null, refId = null, refModel = null, note = '', meta = null, acpEligible = false, createdBy = null, createdAt = new Date() }) {
  const seq = await nextSeq('ledger');
  const doc = {
    seq,
    user,
    branch,
    type,
    amount,
    balanceAfter,
    refId,
    refModel,
    note: String(note ?? '').trim().slice(0, 280),
    meta,
    acpEligible,
    createdBy,
    createdAt,
    weekKey: weekKey(createdAt),
    semesterKey: semesterKey(createdAt),
  };
  doc.hash = PointTransaction.computeHash(doc);
  return PointTransaction.create(doc);
}

/**
 * Atomically move CP on a user's balance and record it in the ledger.
 * Debits never go below zero; failures to write the ledger are compensated.
 */
export async function applyTx({ userId, amount, type, refId, refModel, note, meta, createdBy, acpEligible = false, fromEligible = false, createdAt }) {
  if (!Number.isInteger(amount) || amount === 0) throw new AppError('Point amount must be a non-zero integer', 400);

  const inc = { cpBalance: amount };
  const filter = { _id: userId };
  if (amount > 0) {
    if (acpEligible) inc.acpEligibleCp = amount;
    if (IMPACT_TX_TYPES.includes(type)) inc.lifetimeCp = amount;
  } else {
    filter.cpBalance = { $gte: -amount };
    if (fromEligible) {
      inc.acpEligibleCp = amount;
      filter.acpEligibleCp = { $gte: -amount };
    }
  }

  const user = await User.findOneAndUpdate(filter, { $inc: inc }, { new: true, projection: { cpBalance: 1, acpEligibleCp: 1, branch: 1 } });
  if (!user) {
    const exists = await User.exists({ _id: userId });
    throw exists ? new AppError('Not enough CP for that move 🫠', 400) : new AppError('User not found', 404);
  }

  // Spending draws from non-eligible CP first; eligible CP can never exceed the balance.
  if (amount < 0 && !fromEligible && user.acpEligibleCp > user.cpBalance) {
    await User.collection.updateOne({ _id: user._id }, [{ $set: { acpEligibleCp: { $min: ['$acpEligibleCp', '$cpBalance'] } } }]);
  }

  try {
    const tx = await recordTx({
      user: user._id,
      branch: user.branch,
      type,
      amount,
      balanceAfter: user.cpBalance,
      refId,
      refModel,
      note,
      meta,
      acpEligible: amount > 0 && acpEligible,
      createdBy,
      createdAt,
    });
    return { tx, balance: user.cpBalance };
  } catch (err) {
    const revert = Object.fromEntries(Object.entries(inc).map(([k, v]) => [k, -v]));
    await User.updateOne({ _id: user._id }, { $inc: revert });
    throw err;
  }
}

export const isComboActive = (user) => Boolean(user?.combo?.completedAt && user.combo.weekKey === weekKey());

/**
 * Award an activity earning with all live boosts applied:
 * extra (e.g. SOS 2x) × global multiplier × Campus Double-Points × Circular Combo boost.
 */
export async function awardEarning(userId, base, { type, refId, refModel, note, createdBy, extraMultipliers = [], skipBoosts = false } = {}) {
  const multipliers = [...extraMultipliers];
  if (!skipBoosts) {
    const s = await getSettings();
    const user = await User.findById(userId).select('combo').lean();
    if (s.cp.globalMultiplier !== 1) multipliers.push({ label: 'Campus multiplier', factor: s.cp.globalMultiplier });
    if (isDoublePointsActive(s)) multipliers.push({ label: 'Campus Double-Points', factor: s.cp.doublePointMultiplier });
    if (isComboActive(user)) multipliers.push({ label: 'Circular Combo boost', factor: 1 + s.cp.comboBonusPct / 100 });
  }
  const amount = Math.max(1, Math.round(multipliers.reduce((acc, m) => acc * m.factor, base)));
  const result = await applyTx({
    userId,
    amount,
    type,
    refId,
    refModel,
    note,
    createdBy,
    acpEligible: true,
    meta: { base, multipliers },
  });
  return { ...result, amount, multipliers };
}
