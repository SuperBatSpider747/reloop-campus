import crypto from 'node:crypto';
import StoreItem from '../models/StoreItem.js';
import User from '../models/User.js';
import { ROLES, ITEM_STATUS, TX, STORE_CATEGORIES, STORE_CATEGORY_IDS } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, pageMeta, skipFor, escapeRegex, sameId } from '../utils/http.js';
import { addHours, addMinutes, daysAgo } from '../utils/time.js';
import { fileUrl } from '../middleware/upload.js';
import { applyTx } from '../services/ledger.service.js';
import { getSettings } from '../services/settings.service.js';
import { isActiveVolunteer, stealCheck, pricingFor, wishlistTokens } from '../services/store.service.js';
import { awardBadge, markComboActivity, checkMilestoneBadges } from '../services/gamification.service.js';
import { notify } from '../services/notification.service.js';
import PointTransaction from '../models/PointTransaction.js';

const SELLER = { path: 'seller', select: 'name branch avatar' };
const BUYER = { path: 'buyer', select: 'name branch avatar' };

async function loadItem(id, { withCode = false } = {}) {
  const q = StoreItem.findById(id);
  if (withCode) q.select('+handoverCode');
  const item = await q;
  if (!item) throw new AppError('Item not found', 404);
  return item;
}

function clearClaim() {
  return { $set: { status: ITEM_STATUS.AVAILABLE }, $unset: { buyer: 1, claimedAt: 1, handoverCode: 1, meetup: 1, escrow: 1 } };
}

async function refundEscrow(item, actorId, reason) {
  const released = await StoreItem.findOneAndUpdate({ _id: item._id, status: ITEM_STATUS.RESERVED }, clearClaim(), { new: true });
  assert(released, 'This claim is no longer active', 409);
  await applyTx({
    userId: item.buyer,
    amount: item.escrow.amount,
    type: TX.ESCROW_REFUND,
    refId: item._id,
    refModel: 'StoreItem',
    note: `Escrow refund: ${item.title} (${reason})`,
    createdBy: actorId,
  });
  return released;
}

export async function createListing(req, res) {
  const s = await getSettings();
  const { title, description, category, condition, cpPrice } = req.body;
  const photos = (req.files ?? []).map(fileUrl);
  assert(photos.length >= 1, 'Add at least one photo 📸');
  assert(cpPrice >= s.store.minPrice && cpPrice <= s.store.maxPrice, `Price must be between ${s.store.minPrice} and ${s.store.maxPrice} CP`);

  const active = await StoreItem.countDocuments({ seller: req.user._id, status: { $in: [ITEM_STATUS.AVAILABLE, ITEM_STATUS.RESERVED] } });
  assert(active < s.store.maxActiveListings, `Max ${s.store.maxActiveListings} active listings — sell something first 🛍️`, 429);

  const steal = await stealCheck(category, cpPrice, s);
  const item = await StoreItem.create({
    seller: req.user._id,
    sellerBranch: req.user.branch,
    title,
    description,
    category,
    condition,
    cpPrice,
    photos,
    ...steal,
  });
  await User.updateOne({ _id: req.user._id }, { $inc: { 'stats.listings': 1 } });
  await markComboActivity(req.user._id, 'listing');

  const label = STORE_CATEGORIES.find((c) => c.id === category)?.label ?? category;
  const tokens = wishlistTokens(title, label, category.replace('_', ' '));
  const watchers = await User.find({ _id: { $ne: req.user._id }, role: ROLES.STUDENT, isActive: true, wishlist: { $in: tokens } }).select('_id').lean();
  await notify(watchers.map((w) => w._id), {
    type: 'wishlist',
    title: `👀 Wishlist ping: ${title}`,
    body: `Just listed for ${cpPrice} CP${item.isSteal ? ' — and it’s a certified Steal 🏷️' : ''}. Move fast.`,
    refId: item._id,
    refModel: 'StoreItem',
  });

  await item.populate(SELLER);
  send(res, { item, wishlistPings: watchers.length }, 201);
}

export async function listItems(req, res) {
  const { page, limit, q, category, steal, minPrice, maxPrice, sort, status } = req.query;
  const filter = { status: status && status !== ITEM_STATUS.REMOVED ? status : ITEM_STATUS.AVAILABLE };
  if (category) filter.category = category;
  if (steal !== undefined) filter.isSteal = steal;
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.cpPrice = {};
    if (minPrice !== undefined) filter.cpPrice.$gte = minPrice;
    if (maxPrice !== undefined) filter.cpPrice.$lte = maxPrice;
  }
  const order = { new: { createdAt: -1 }, price_asc: { cpPrice: 1 }, price_desc: { cpPrice: -1 } }[sort];
  const [items, total] = await Promise.all([
    StoreItem.find(filter).sort(order).skip(skipFor(page, limit)).limit(limit).populate(SELLER),
    StoreItem.countDocuments(filter),
  ]);
  send(res, items, 200, pageMeta(page, limit, total));
}

export async function categoryStats(_req, res) {
  const rows = await StoreItem.aggregate([
    { $match: { status: { $in: [ITEM_STATUS.AVAILABLE, ITEM_STATUS.RESERVED, ITEM_STATUS.SOLD] }, createdAt: { $gte: daysAgo(90) } } },
    {
      $group: {
        _id: '$category',
        avgPrice: { $avg: '$cpPrice' },
        listed: { $sum: 1 },
        available: { $sum: { $cond: [{ $eq: ['$status', ITEM_STATUS.AVAILABLE] }, 1, 0] } },
        steals: { $sum: { $cond: [{ $and: ['$isSteal', { $eq: ['$status', ITEM_STATUS.AVAILABLE] }] }, 1, 0] } },
      },
    },
  ]);
  send(
    res,
    STORE_CATEGORIES.map((c) => {
      const r = rows.find((x) => x._id === c.id);
      return { ...c, avgPrice: r ? Math.round(r.avgPrice) : null, listed: r?.listed ?? 0, available: r?.available ?? 0, steals: r?.steals ?? 0 };
    }),
  );
}

export async function dropOfDay(req, res) {
  const s = await getSettings();
  const now = new Date();
  const volunteer = await isActiveVolunteer(req.user._id, s);

  // 1. Prefer an active Admin-featured Drop of the Day
  const dropItem = await StoreItem.findOne({
    isDropOfDay: true,
    'drop.endsAt': { $gt: now },
    status: ITEM_STATUS.AVAILABLE,
  }).populate(SELLER);

  if (dropItem) {
    const savingsPct =
      dropItem.categoryAvgAtListing && dropItem.categoryAvgAtListing > dropItem.cpPrice
        ? Math.round(((dropItem.categoryAvgAtListing - dropItem.cpPrice) / dropItem.categoryAvgAtListing) * 100)
        : 0;
    return send(res, {
      kind: 'drop',
      item: dropItem,
      perks: {
        isActiveVolunteer: volunteer,
        savingsPct,
        ...pricingFor(dropItem, volunteer, now),
        howToUnlock: volunteer
          ? null
          : `Finish a verified cleanup (last ${s.store.volunteerActiveDays} days) to unlock early access + ${dropItem.drop.volunteerDiscountPct}% off ⚡`,
      },
    });
  }

  // 2. Otherwise automatically highlight the best live Steal Deal (or lowest-price available item) as Top Deal of the Day
  const topDeal =
    (await StoreItem.findOne({ status: ITEM_STATUS.AVAILABLE, isSteal: true }).sort({ cpPrice: 1, createdAt: -1 }).populate(SELLER)) ||
    (await StoreItem.findOne({ status: ITEM_STATUS.AVAILABLE }).sort({ createdAt: -1 }).populate(SELLER));

  if (!topDeal) return send(res, null);

  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  const savingsPct =
    topDeal.categoryAvgAtListing && topDeal.categoryAvgAtListing > topDeal.cpPrice
      ? Math.round(((topDeal.categoryAvgAtListing - topDeal.cpPrice) / topDeal.categoryAvgAtListing) * 100)
      : 0;

  send(res, {
    kind: 'top_deal',
    item: topDeal,
    perks: {
      isActiveVolunteer: volunteer,
      listPrice: topDeal.cpPrice,
      effectivePrice: topDeal.cpPrice,
      discountPct: 0,
      savingsPct,
      earlyAccessLive: false,
      earlyAccessEndsAt: null,
      dropEndsAt: endOfDay,
      canClaim: !sameId(topDeal.seller?._id ?? topDeal.seller, req.user._id),
      blockedReason: sameId(topDeal.seller?._id ?? topDeal.seller, req.user._id) ? 'Your own listing' : null,
      howToUnlock: null,
    },
  });
}

export async function getItem(req, res) {
  const s = await getSettings();
  const item = await StoreItem.findById(req.params.id).select('+handoverCode').populate([SELLER, BUYER]);
  if (!item || (item.status === ITEM_STATUS.REMOVED && req.user.role !== ROLES.ADMIN)) throw new AppError('Item not found', 404);
  const isBuyer = sameId(item.buyer, req.user._id);
  const volunteer = await isActiveVolunteer(req.user._id, s);
  send(res, {
    item: { ...item.toJSON(), ...(isBuyer && item.status === ITEM_STATUS.RESERVED ? { handoverCode: item.handoverCode } : {}) },
    pricing: pricingFor(item, volunteer),
    viewer: { isSeller: sameId(item.seller, req.user._id), isBuyer, isActiveVolunteer: volunteer },
  });
}

export async function myStore(req, res) {
  const uid = req.user._id;
  const [listings, purchases] = await Promise.all([
    StoreItem.find({ seller: uid, status: { $ne: ITEM_STATUS.REMOVED } }).sort({ createdAt: -1 }).populate(BUYER),
    StoreItem.find({ buyer: uid }).select('+handoverCode').sort({ claimedAt: -1 }).populate(SELLER),
  ]);
  send(res, {
    listings,
    purchases: purchases.map((p) => ({ ...p.toJSON(), ...(p.status === ITEM_STATUS.RESERVED ? { handoverCode: p.handoverCode } : {}) })),
    escrowHeld: purchases.filter((p) => p.status === ITEM_STATUS.RESERVED).reduce((sum, p) => sum + (p.escrow?.amount ?? 0), 0),
    escrowIncoming: listings.filter((l) => l.status === ITEM_STATUS.RESERVED).reduce((sum, l) => sum + (l.escrow?.amount ?? 0), 0),
  });
}

export async function updateListing(req, res) {
  const s = await getSettings();
  const item = await loadItem(req.params.id);
  assert(sameId(item.seller, req.user._id), 'Not your listing', 403);
  assert(item.status === ITEM_STATUS.AVAILABLE, 'Listings can only be edited while available', 409);
  if (req.body.cpPrice !== undefined) {
    assert(req.body.cpPrice >= s.store.minPrice && req.body.cpPrice <= s.store.maxPrice, `Price must be between ${s.store.minPrice} and ${s.store.maxPrice} CP`);
    Object.assign(req.body, await stealCheck(item.category, req.body.cpPrice, s, item._id));
  }
  item.set(req.body);
  await item.save();
  send(res, await item.populate(SELLER));
}

export async function deleteListing(req, res) {
  const item = await loadItem(req.params.id);
  const isAdmin = req.user.role === ROLES.ADMIN;
  assert(isAdmin || sameId(item.seller, req.user._id), 'Not your listing', 403);
  assert(item.status !== ITEM_STATUS.SOLD, 'Sold items stay in the history books', 409);
  if (item.status === ITEM_STATUS.RESERVED) {
    assert(isAdmin, 'Cancel the active claim before removing this listing', 409);
    await refundEscrow(item, req.user._id, 'listing removed by moderator');
    await notify([item.buyer], { type: 'escrow', title: '↩️ Claim refunded', body: `"${item.title}" was removed by a moderator. Your CP is back.`, refId: item._id, refModel: 'StoreItem' });
  }
  await StoreItem.updateOne({ _id: item._id }, { $set: { status: ITEM_STATUS.REMOVED, isDropOfDay: false } });
  send(res, { removed: true });
}

export async function featureDrop(req, res) {
  const s = await getSettings();
  const item = await loadItem(req.params.id);
  assert(item.status === ITEM_STATUS.AVAILABLE, 'Only available items can be the Drop of the Day', 409);

  const startsAt = req.body.startsAt ?? new Date();
  const hours = req.body.hours ?? s.store.dropDurationHours;
  await StoreItem.updateMany({ isDropOfDay: true, _id: { $ne: item._id } }, { $set: { isDropOfDay: false } });
  item.set({
    isDropOfDay: true,
    drop: {
      startsAt,
      endsAt: addHours(startsAt, hours),
      earlyAccessEndsAt: addMinutes(startsAt, s.store.dropEarlyAccessMinutes),
      volunteerDiscountPct: req.body.volunteerDiscountPct ?? s.store.volunteerDiscountPct,
      featuredBy: req.user._id,
    },
  });
  await item.save();

  const volunteers = await PointTransaction.distinct('user', { type: TX.CLEANUP_REWARD, createdAt: { $gte: daysAgo(s.store.volunteerActiveDays) } });
  await notify(volunteers, {
    type: 'drop',
    title: `⏰ Drop of the Day: ${item.title}`,
    body: `Volunteers get ${s.store.dropEarlyAccessMinutes} min early access + ${item.drop.volunteerDiscountPct}% off. Clock’s ticking.`,
    refId: item._id,
    refModel: 'StoreItem',
  });
  send(res, await item.populate(SELLER));
}

export async function claimItem(req, res) {
  const s = await getSettings();
  const uid = req.user._id;
  const now = new Date();
  const item = await loadItem(req.params.id);
  assert(item.status === ITEM_STATUS.AVAILABLE, 'Already claimed — too slow this time 🐌', 409);
  assert(!sameId(item.seller, uid), "You can't buy your own stuff, nice try 😅", 403);

  const volunteer = await isActiveVolunteer(uid, s);
  const pricing = pricingFor(item, volunteer, now);
  assert(pricing.canClaim, pricing.blockedReason, 403);

  const pairTrades = await StoreItem.countDocuments({
    seller: item.seller,
    buyer: uid,
    status: { $in: [ITEM_STATUS.RESERVED, ITEM_STATUS.SOLD] },
    claimedAt: { $gte: daysAgo(7) },
  });
  assert(pairTrades < s.store.maxPairTradesPerWeek, 'Too many trades with the same seller this week — anti-gaming rule 🛡️', 429);

  const code = String(crypto.randomInt(100000, 1000000));
  const locked = await StoreItem.findOneAndUpdate(
    { _id: item._id, status: ITEM_STATUS.AVAILABLE },
    {
      $set: {
        status: ITEM_STATUS.RESERVED,
        buyer: uid,
        claimedAt: now,
        handoverCode: code,
        meetup: { location: req.body.meetupLocation, time: req.body.meetupTime },
        escrow: { amount: pricing.effectivePrice, heldAt: now },
      },
    },
    { new: true },
  );
  assert(locked, 'Someone sniped it a millisecond before you 😭', 409);

  try {
    const { tx } = await applyTx({
      userId: uid,
      amount: -pricing.effectivePrice,
      type: TX.ESCROW_HOLD,
      refId: item._id,
      refModel: 'StoreItem',
      note: `Escrow hold: ${item.title}`,
      meta: { listPrice: item.cpPrice, discountPct: pricing.discountPct },
    });
    await StoreItem.updateOne({ _id: item._id }, { $set: { 'escrow.holdTx': tx._id } });
  } catch (err) {
    await StoreItem.updateOne({ _id: item._id, buyer: uid, status: ITEM_STATUS.RESERVED }, clearClaim());
    throw err;
  }

  await notify([item.seller], {
    type: 'escrow',
    title: `🤝 "${item.title}" was claimed`,
    body: `${pricing.effectivePrice} CP is locked in escrow. Meet up, get their 6-digit code, confirm the handover.`,
    refId: item._id,
    refModel: 'StoreItem',
  });
  const fresh = await StoreItem.findById(item._id).populate([SELLER, BUYER]);
  send(res, { item: { ...fresh.toJSON(), handoverCode: code }, pricing });
}

export async function confirmHandover(req, res) {
  const uid = req.user._id;
  const item = await loadItem(req.params.id, { withCode: true });
  assert(item.status === ITEM_STATUS.RESERVED, 'No active claim to confirm', 409);
  const isBuyer = sameId(item.buyer, uid);
  const isSeller = sameId(item.seller, uid);
  const isAdmin = req.user.role === ROLES.ADMIN;
  assert(isBuyer || isSeller || isAdmin, 'Only the buyer, seller or an admin can confirm', 403);
  if (isSeller && !isBuyer && !isAdmin) assert(req.body.code === item.handoverCode, 'Handover code mismatch 🔐 — ask the buyer for their code', 400);

  const now = new Date();
  const done = await StoreItem.findOneAndUpdate(
    { _id: item._id, status: ITEM_STATUS.RESERVED },
    { $set: { status: ITEM_STATUS.SOLD, soldAt: now, 'escrow.releasedAt': now }, $unset: { handoverCode: 1 } },
    { new: true },
  );
  assert(done, 'Already confirmed', 409);

  await applyTx({
    userId: item.seller,
    amount: item.escrow.amount,
    type: TX.ESCROW_RELEASE,
    refId: item._id,
    refModel: 'StoreItem',
    note: `Sale settled: ${item.title}`,
    createdBy: uid,
  });
  await Promise.all([
    User.updateOne({ _id: item.seller }, { $inc: { 'stats.sales': 1 } }),
    User.updateOne({ _id: item.buyer }, { $inc: { 'stats.purchases': 1 } }),
  ]);
  if (item.isSteal) await awardBadge(item.buyer, 'steal_hunter');
  await checkMilestoneBadges(item.seller);
  await notify([item.seller, item.buyer], {
    type: 'escrow',
    title: '♻️ Handover complete',
    body: `"${item.title}" found a new home. ${item.escrow.amount} CP released to the seller.`,
    refId: item._id,
    refModel: 'StoreItem',
  });
  send(res, await done.populate([SELLER, BUYER]));
}

export async function cancelClaim(req, res) {
  const uid = req.user._id;
  const item = await loadItem(req.params.id);
  assert(item.status === ITEM_STATUS.RESERVED, 'No active claim to cancel', 409);
  const isBuyer = sameId(item.buyer, uid);
  const isSeller = sameId(item.seller, uid);
  assert(isBuyer || isSeller || req.user.role === ROLES.ADMIN, 'Not your deal', 403);

  const buyerId = item.buyer;
  const released = await refundEscrow(item, uid, isBuyer ? 'buyer cancelled' : isSeller ? 'seller cancelled' : 'admin cancelled');
  await notify([isBuyer ? item.seller : buyerId, ...(isBuyer || isSeller ? [] : [item.seller])], {
    type: 'escrow',
    title: '↩️ Claim cancelled',
    body: `The deal on "${item.title}" was called off. Escrow refunded, item back on the shelf.`,
    refId: item._id,
    refModel: 'StoreItem',
  });
  send(res, await released.populate(SELLER));
}

export const categories = (_req, res) => send(res, STORE_CATEGORIES.filter((c) => STORE_CATEGORY_IDS.includes(c.id)));
