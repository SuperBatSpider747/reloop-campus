import PointTransaction from '../models/PointTransaction.js';
import StoreItem from '../models/StoreItem.js';
import { ITEM_STATUS, TX } from '../config/constants.js';
import { daysAgo } from '../utils/time.js';

/** Active volunteer = at least one verified cleanup reward in the last N days. */
export async function isActiveVolunteer(userId, s) {
  if (!userId) return false;
  const hit = await PointTransaction.exists({ user: userId, type: TX.CLEANUP_REWARD, createdAt: { $gte: daysAgo(s.store.volunteerActiveDays) } });
  return Boolean(hit);
}

export async function categoryAverage(category, s, excludeId) {
  const match = {
    category,
    status: { $in: [ITEM_STATUS.AVAILABLE, ITEM_STATUS.RESERVED, ITEM_STATUS.SOLD] },
    createdAt: { $gte: daysAgo(90) },
  };
  if (excludeId) match._id = { $ne: excludeId };
  const [row] = await StoreItem.aggregate([{ $match: match }, { $group: { _id: null, avg: { $avg: '$cpPrice' }, n: { $sum: 1 } } }]);
  if (!row || row.n < s.store.stealMinSamples) return null;
  return Math.round(row.avg);
}

export async function stealCheck(category, cpPrice, s, excludeId) {
  const avg = await categoryAverage(category, s, excludeId);
  return { categoryAvgAtListing: avg, isSteal: avg !== null && cpPrice <= (avg * s.store.stealThresholdPct) / 100 };
}

/** Pricing + access rules for an item, including Drop-of-the-Day volunteer perks. */
export function pricingFor(item, isVolunteer, now = new Date()) {
  const drop = item.drop ?? {};
  const dropLive = Boolean(item.isDropOfDay && drop.startsAt <= now && drop.endsAt > now);
  const earlyAccessLive = dropLive && drop.earlyAccessEndsAt > now;
  const discountPct = dropLive && isVolunteer ? drop.volunteerDiscountPct ?? 0 : 0;
  const effectivePrice = Math.max(1, Math.round(item.cpPrice * (1 - discountPct / 100)));
  let blockedReason = null;
  if (item.status !== ITEM_STATUS.AVAILABLE) blockedReason = 'Already claimed';
  else if (item.isDropOfDay && drop.startsAt > now) blockedReason = 'Drop has not started yet';
  else if (earlyAccessLive && !isVolunteer) blockedReason = 'Early access is volunteers-only — join a cleanup to unlock ⚡';
  return {
    dropLive,
    earlyAccessLive,
    discountPct,
    listPrice: item.cpPrice,
    effectivePrice,
    canClaim: !blockedReason,
    blockedReason,
    dropEndsAt: dropLive ? drop.endsAt : null,
    earlyAccessEndsAt: earlyAccessLive ? drop.earlyAccessEndsAt : null,
  };
}

/** Wishlist matching tokens: words (3+ chars) and bigrams from title + category. */
export function wishlistTokens(...texts) {
  const words = texts.join(' ').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);
  const bigrams = words.slice(1).map((w, i) => `${words[i]} ${w}`);
  return [...new Set([...words, ...bigrams])];
}
