import mongoose from 'mongoose';
import User from '../models/User.js';
import PointTransaction from '../models/PointTransaction.js';
import { BADGES, BADGE_RULES, COMBO_BASE_TYPES, ROLES, TX } from '../config/constants.js';
import { dayKey, weekKey } from '../utils/time.js';
import { awardEarning } from './ledger.service.js';
import { getSettings } from './settings.service.js';
import { notify } from './notification.service.js';

export async function awardBadge(userId, key) {
  const res = await User.updateOne({ _id: userId, 'badges.key': { $ne: key } }, { $push: { badges: { key, earnedAt: new Date() } } });
  if (!res.modifiedCount) return false;
  const b = BADGES[key];
  await notify([userId], { type: 'badge', title: `${b.emoji} Badge unlocked: ${b.title}`, body: `${b.description}. Equip it as your aura title 💅` });
  return true;
}

export async function checkMilestoneBadges(userId) {
  const user = await User.findById(userId).select('stats streak').lean();
  if (!user) return [];
  const s = user.stats ?? {};
  const unlocked = [];
  const rules = [
    ['trash_slayer', s.cleanups >= BADGE_RULES.trash_slayer.cleanups],
    ['zero_waste_plug', s.sales >= BADGE_RULES.zero_waste_plug.sales && s.charityDrops >= BADGE_RULES.zero_waste_plug.charityDrops],
    ['charity_champ', s.charityDrops >= BADGE_RULES.charity_champ.charityDrops],
    ['streak_7', (user.streak?.longest ?? 0) >= BADGE_RULES.streak_7.streak],
  ];
  for (const [key, ok] of rules) if (ok && (await awardBadge(userId, key))) unlocked.push(key);
  return unlocked;
}

export async function updateStreak(userId) {
  const user = await User.findById(userId).select('streak role').lean();
  if (!user || user.role !== ROLES.STUDENT) return null;
  const today = dayKey();
  const last = user.streak?.lastActiveDay ?? null;
  if (last === today) return user.streak.current;

  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const current = last === yesterday ? (user.streak?.current ?? 0) + 1 : 1;
  const longest = Math.max(current, user.streak?.longest ?? 0);
  const res = await User.updateOne(
    { _id: userId, 'streak.lastActiveDay': last },
    { $set: { 'streak.current': current, 'streak.longest': longest, 'streak.lastActiveDay': today } },
  );
  if (!res.modifiedCount) return null;

  if (current % 7 === 0) {
    const s = await getSettings();
    if (s.cp.streakBonus > 0) {
      await awardEarning(userId, s.cp.streakBonus, { type: TX.STREAK_BONUS, note: `${current}-day streak bonus 🔥`, skipBoosts: true });
    }
  }
  if (current >= BADGE_RULES.streak_7.streak) await awardBadge(userId, 'streak_7');
  return current;
}

/** Earn CP for an activity and keep the streak alive. */
export async function earn(userId, base, opts = {}) {
  const result = await awardEarning(userId, base, opts);
  await updateStreak(userId);
  return result;
}

/**
 * Circular Combo: 1 verified cleanup + 1 store listing + 1 verified charity drop in the same ISO week.
 * On completion: lump bonus = comboBonusPct% of this week's activity CP, then a +comboBonusPct% boost on further earnings.
 */
export async function markComboActivity(userId, kind) {
  const wk = weekKey();
  const user = await User.findById(userId).select('combo role').lean();
  if (!user || user.role !== ROLES.STUDENT) return null;

  const fresh = { weekKey: wk, cleanup: false, listing: false, charity: false, completedAt: null };
  const combo = user.combo?.weekKey === wk ? { ...fresh, ...user.combo } : fresh;
  if (combo[kind]) return { combo, completedNow: false };

  combo[kind] = true;
  const completes = combo.cleanup && combo.listing && combo.charity && !combo.completedAt;
  if (completes) combo.completedAt = new Date();

  const filter = { _id: userId };
  if (completes) filter.$or = [{ 'combo.weekKey': { $ne: wk } }, { 'combo.completedAt': null }];
  const res = await User.updateOne(filter, { $set: { combo } });
  if (!completes || !res.modifiedCount) return { combo, completedNow: false };

  const s = await getSettings();
  const [agg] = await PointTransaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)), weekKey: wk, type: { $in: COMBO_BASE_TYPES }, amount: { $gt: 0 } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  const bonus = Math.max(s.cp.comboMinBonus, Math.round(((agg?.total ?? 0) * s.cp.comboBonusPct) / 100));
  await awardEarning(userId, bonus, { type: TX.COMBO_BONUS, note: 'Circular Combo unlocked ♻️ cleanup + listing + charity', skipBoosts: true });
  await awardBadge(userId, 'combo_king');
  await notify([userId], {
    type: 'combo',
    title: `♻️ Circular Combo! +${bonus} CP`,
    body: `Full loop this week. Every earning until Sunday gets a +${s.cp.comboBonusPct}% boost.`,
  });
  return { combo, completedNow: true, bonus };
}
