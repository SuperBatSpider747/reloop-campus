import CharityDrop from '../models/CharityDrop.js';
import CharityBatch from '../models/CharityBatch.js';
import User from '../models/User.js';
import { ROLES, CHARITY_STATUS, TX } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, pageMeta, skipFor, sameId } from '../utils/http.js';
import { dayKey, secondsUntil } from '../utils/time.js';
import { assertBranchAuthority } from '../middleware/auth.js';
import { getSettings, isDoublePointsActive } from '../services/settings.service.js';
import { earn, markComboActivity, checkMilestoneBadges } from '../services/gamification.service.js';
import { bumpMilestone } from '../services/charity.service.js';
import { notify } from '../services/notification.service.js';

const DONOR = { path: 'donor', select: 'name branch avatar' };

export async function milestone(_req, res) {
  const s = await getSettings();
  const { milestoneTarget: target, milestoneCurrent: current, milestoneCycle: cycle, history } = s.charity;
  const active = isDoublePointsActive(s);
  send(res, {
    target,
    current,
    cycle,
    pct: Math.min(100, Math.round((current / target) * 100)),
    kitsToGo: Math.max(0, target - current),
    doublePoints: {
      active,
      until: active ? s.events.doublePointsUntil : null,
      secondsLeft: active ? secondsUntil(s.events.doublePointsUntil) : 0,
      reason: active ? s.events.doublePointsReason : null,
      multiplier: s.cp.doublePointMultiplier,
    },
    history: (history ?? []).slice(-5).reverse(),
  });
}

export async function logDrop(req, res) {
  const s = await getSettings();
  const { category, items, kitCount, dropDesk, note } = req.body;
  if (category === 'food') {
    const bad = items.filter((i) => !s.charity.approvedFoodTypes.includes(i.foodType));
    assert(!bad.length, `Not accepted at the desk: ${bad.map((i) => `${i.name} (${i.foodType})`).join(', ')}. Sealed/packaged/fresh produce only 🍎`);
  }
  const pending = await CharityDrop.countDocuments({ donor: req.user._id, status: CHARITY_STATUS.LOGGED });
  assert(pending < s.charity.maxPendingPerUser, `You have ${pending} drops awaiting the desk — get those verified first`, 429);

  const drop = await CharityDrop.create({
    donor: req.user._id,
    donorBranch: req.user.branch,
    category,
    items: category === 'clothes' ? items.map(({ foodType, ...rest }) => rest) : items,
    kitCount,
    ...(dropDesk ? { dropDesk } : {}),
    note,
  });
  send(res, await drop.populate(DONOR), 201);
}

export async function myDrops(req, res) {
  const drops = await CharityDrop.find({ donor: req.user._id }).sort({ createdAt: -1 }).populate('batchId', 'code ngoName status handedOverAt');
  send(res, drops);
}

export async function listDrops(req, res) {
  const { page, limit, status, category, branch } = req.query;
  const filter = {};
  if (req.user.role === ROLES.INCHARGE) filter.donorBranch = req.user.branch;
  else if (branch) filter.donorBranch = branch;
  if (status) filter.status = status;
  if (category) filter.category = category;
  const [items, total] = await Promise.all([
    CharityDrop.find(filter).sort({ createdAt: -1 }).skip(skipFor(page, limit)).limit(limit).populate([DONOR, { path: 'verifiedBy', select: 'name role' }]),
    CharityDrop.countDocuments(filter),
  ]);
  send(res, items, 200, pageMeta(page, limit, total));
}

export async function verifyDrop(req, res) {
  const { approve, verifiedKits, note } = req.body;
  const drop = await CharityDrop.findById(req.params.id);
  if (!drop) throw new AppError('Drop not found', 404);
  assert(drop.status === CHARITY_STATUS.LOGGED, 'This drop was already processed', 409);
  assertBranchAuthority(req.user, [drop.donorBranch]);
  assert(!sameId(drop.donor, req.user._id), "You can't verify your own drop", 403);

  const s = await getSettings();
  const kits = approve ? verifiedKits ?? drop.kitCount : 0;
  const claimed = await CharityDrop.findOneAndUpdate(
    { _id: drop._id, status: CHARITY_STATUS.LOGGED },
    {
      $set: {
        status: approve ? CHARITY_STATUS.VERIFIED : CHARITY_STATUS.REJECTED,
        verifiedBy: req.user._id,
        verifiedAt: new Date(),
        verificationNote: note,
        verifiedKits: kits,
      },
    },
    { new: true },
  );
  assert(claimed, 'Already processed by someone else', 409);

  if (!approve) {
    await notify([drop.donor], { type: 'charity', title: '🙅 Drop not accepted', body: note ?? 'The desk could not accept this drop. Check the guidelines and retry.', refId: drop._id, refModel: 'CharityDrop' });
    return send(res, await claimed.populate(DONOR));
  }

  const perItem = s.cp.charityPerItem[drop.category];
  const base = Math.min(s.cp.charityMaxPerDrop, drop.items.reduce((sum, i) => sum + i.qty * perItem, 0));
  const { amount } = await earn(drop.donor, base, {
    type: TX.CHARITY_REWARD,
    refId: drop._id,
    refModel: 'CharityDrop',
    note: `Charity drop (${drop.category}) verified`,
    createdBy: req.user._id,
  });
  await CharityDrop.updateOne({ _id: drop._id }, { $set: { cpAwarded: amount } });
  await User.updateOne({ _id: drop.donor }, { $inc: { 'stats.charityDrops': 1 } });
  await markComboActivity(drop.donor, 'charity');
  await checkMilestoneBadges(drop.donor);
  const meter = await bumpMilestone(kits);

  await notify([drop.donor], {
    type: 'charity',
    title: `💚 Drop verified — +${amount} CP`,
    body: `${kits} kit(s) added to the Campus Milestone Meter. Batching for our NGO partners soon.`,
    refId: drop._id,
    refModel: 'CharityDrop',
  });
  send(res, { drop: await CharityDrop.findById(drop._id).populate(DONOR), milestone: meter });
}

export async function createBatch(req, res) {
  const { ngoName, ngoContact, category, dropIds } = req.body;
  const filter = { status: CHARITY_STATUS.VERIFIED, batchId: null };
  if (category !== 'mixed') filter.category = category;
  if (dropIds?.length) filter._id = { $in: dropIds };
  const drops = await CharityDrop.find(filter).select('items verifiedKits');
  assert(drops.length, 'No verified, unbatched drops match — nothing to batch yet', 400);

  const prefix = `NGO-${dayKey().replaceAll('-', '')}`;
  const sameDay = await CharityBatch.countDocuments({ code: { $regex: `^${prefix}` } });
  const batch = await CharityBatch.create({
    code: `${prefix}-${String(sameDay + 1).padStart(3, '0')}`,
    ngoName,
    ngoContact,
    category,
    drops: drops.map((d) => d._id),
    totals: {
      drops: drops.length,
      items: drops.reduce((sum, d) => sum + d.items.reduce((a, i) => a + i.qty, 0), 0),
      kits: drops.reduce((sum, d) => sum + (d.verifiedKits ?? 0), 0),
    },
    createdBy: req.user._id,
  });
  await CharityDrop.updateMany(
    { _id: { $in: batch.drops }, status: CHARITY_STATUS.VERIFIED, batchId: null },
    { $set: { status: CHARITY_STATUS.BATCHED, batchId: batch._id } },
  );
  send(res, batch, 201);
}

export async function listBatches(_req, res) {
  const batches = await CharityBatch.find().sort({ createdAt: -1 }).populate([{ path: 'createdBy', select: 'name' }, { path: 'handedOverBy', select: 'name' }]);
  send(res, batches);
}

export async function handoverBatch(req, res) {
  const batch = await CharityBatch.findOneAndUpdate(
    { _id: req.params.id, status: 'ready' },
    { $set: { status: 'handed_over', handedOverAt: new Date(), handedOverBy: req.user._id, receiptNote: req.body.receiptNote } },
    { new: true },
  );
  if (!batch) throw new AppError('Batch not found or already handed over', 409);
  await CharityDrop.updateMany({ batchId: batch._id }, { $set: { status: CHARITY_STATUS.HANDED_OVER } });
  const donors = await CharityDrop.distinct('donor', { batchId: batch._id });
  await notify(donors, {
    type: 'charity',
    title: `📦 Your donation reached ${batch.ngoName}`,
    body: `Batch ${batch.code} (${batch.totals.kits} kits) was handed over. You made that happen 💚`,
  });
  send(res, batch);
}
