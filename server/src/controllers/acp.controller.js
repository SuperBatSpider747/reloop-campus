import User from '../models/User.js';
import PointTransaction from '../models/PointTransaction.js';
import { TX } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send } from '../utils/http.js';
import { semesterKey } from '../utils/time.js';
import { recordTx } from '../services/ledger.service.js';
import { getSettings } from '../services/settings.service.js';

const GAUGE_FIELDS = 'cpBalance acpEligibleCp acpEarned acpSemester lastAcpConversionAt stats branch';

/** Pure ACP Fuel Gauge computation (no I/O) — shared by GET /gauge and POST /convert. */
export function acpGauge(user, s, now = new Date()) {
  const per = s.acp.cpPerAcp;
  const sem = semesterKey(now);
  const usedThisSemester = user.acpSemester?.key === sem ? user.acpSemester.earned : 0;
  const remainingCap = Math.max(0, s.acp.semesterCap - usedThisSemester);
  const eligibleCp = Math.min(user.acpEligibleCp ?? 0, user.cpBalance ?? 0);
  const verifiedActivities = (user.stats?.cleanups ?? 0) + (user.stats?.charityDrops ?? 0);
  const cooldownEndsAt =
    s.acp.cooldownHours > 0 && user.lastAcpConversionAt
      ? new Date(new Date(user.lastAcpConversionAt).getTime() + s.acp.cooldownHours * 3_600_000)
      : null;

  const blockers = [];
  if (verifiedActivities < s.acp.minVerifiedActivities) {
    blockers.push(`Complete ${s.acp.minVerifiedActivities - verifiedActivities} more verified cleanup/charity drop(s) to unlock conversions`);
  }
  if (cooldownEndsAt && cooldownEndsAt > now) blockers.push('Cooldown active — one conversion per window');
  if (remainingCap === 0) blockers.push('Semester ACP cap reached — see you next sem 🎓');

  const affordable = Math.min(Math.floor(eligibleCp / per), remainingCap, s.acp.maxPerConversion);
  const tiers = [...s.acp.tiers].sort((a, b) => a.acp - b.acp);
  const currentTier = tiers.filter((t) => t.acp <= user.acpEarned).at(-1) ?? null;
  const nextTier = tiers.find((t) => t.acp > user.acpEarned) ?? null;

  return {
    semester: sem,
    cpPerAcp: per,
    cpBalance: user.cpBalance,
    eligibleCp,
    nonEligibleCp: user.cpBalance - eligibleCp,
    fuelPct: Math.min(100, Math.round((eligibleCp / per) * 100)),
    cpToNextAcp: eligibleCp >= per ? 0 : per - eligibleCp,
    acpEarned: user.acpEarned,
    usedThisSemester,
    semesterCap: s.acp.semesterCap,
    remainingCap,
    currentTier,
    nextTier,
    cpToNextTier: nextTier ? Math.max(0, (nextTier.acp - user.acpEarned) * per - eligibleCp) : 0,
    maxConvertible: blockers.length ? 0 : affordable,
    canConvert: !blockers.length && affordable > 0,
    cooldownEndsAt: cooldownEndsAt && cooldownEndsAt > now ? cooldownEndsAt : null,
    blockers,
    rules: {
      maxPerConversion: s.acp.maxPerConversion,
      cooldownHours: s.acp.cooldownHours,
      minVerifiedActivities: s.acp.minVerifiedActivities,
      eligibility: 'Only CP from verified reports, cleanups, charity drops and bonuses converts. Store-sale CP is spendable, not convertible.',
    },
  };
}

export async function gauge(req, res) {
  const s = await getSettings();
  const user = await User.findById(req.user._id).select(GAUGE_FIELDS).lean();
  send(res, acpGauge(user, s));
}

export async function convert(req, res) {
  const { acp } = req.body;
  const s = await getSettings();
  const uid = req.user._id;
  const now = new Date();
  const user = await User.findById(uid).select(GAUGE_FIELDS).lean();
  const state = acpGauge(user, s, now);
  assert(!state.blockers.length, state.blockers[0], 400);
  assert(acp <= state.maxConvertible, `You can convert up to ${state.maxConvertible} ACP right now`, 400);

  const cost = acp * s.acp.cpPerAcp;
  const sem = semesterKey(now);
  const cooldownCutoff = new Date(now.getTime() - s.acp.cooldownHours * 3_600_000);
  const base = {
    _id: uid,
    cpBalance: { $gte: cost },
    acpEligibleCp: { $gte: cost },
    ...(s.acp.cooldownHours > 0
      ? { $or: [{ lastAcpConversionAt: null }, { lastAcpConversionAt: { $lte: cooldownCutoff } }] }
      : {}),
  };
  const inc = { cpBalance: -cost, acpEligibleCp: -cost, acpEarned: acp };

  let sameSemester = true;
  let updated = await User.findOneAndUpdate(
    { ...base, 'acpSemester.key': sem, 'acpSemester.earned': { $lte: s.acp.semesterCap - acp } },
    { $inc: { ...inc, 'acpSemester.earned': acp }, $set: { lastAcpConversionAt: now } },
    { new: true },
  );
  if (!updated) {
    sameSemester = false;
    updated = await User.findOneAndUpdate(
      { ...base, 'acpSemester.key': { $ne: sem } },
      { $inc: inc, $set: { lastAcpConversionAt: now, acpSemester: { key: sem, earned: acp } } },
      { new: true },
    );
  }
  if (!updated) throw new AppError('Conversion blocked by a cap/cooldown check — refresh and retry', 409);

  try {
    await recordTx({
      user: uid,
      branch: updated.branch,
      type: TX.ACP_CONVERSION,
      amount: -cost,
      balanceAfter: updated.cpBalance,
      note: `Converted ${cost} CP → ${acp} ACP`,
      meta: { acp, cpPerAcp: s.acp.cpPerAcp, semester: sem },
      createdAt: now,
    });
  } catch (err) {
    const revertInc = { cpBalance: cost, acpEligibleCp: cost, acpEarned: -acp, ...(sameSemester ? { 'acpSemester.earned': -acp } : {}) };
    const revertSet = { lastAcpConversionAt: user.lastAcpConversionAt ?? null, ...(sameSemester ? {} : { acpSemester: user.acpSemester ?? { key: null, earned: 0 } }) };
    await User.updateOne({ _id: uid }, { $inc: revertInc, $set: revertSet });
    throw err;
  }

  const fresh = await User.findById(uid).select(GAUGE_FIELDS).lean();
  send(res, { converted: { acp, cp: cost }, gauge: acpGauge(fresh, s) });
}

export async function history(req, res) {
  const rows = await PointTransaction.find({ user: req.user._id, type: TX.ACP_CONVERSION }).sort({ createdAt: -1 }).limit(50).lean();
  send(res, rows.map((r) => ({ _id: r._id, acp: r.meta?.acp, cp: -r.amount, semester: r.meta?.semester, createdAt: r.createdAt })));
}
