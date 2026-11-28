import User from '../models/User.js';
import WasteReport from '../models/WasteReport.js';
import StoreItem from '../models/StoreItem.js';
import CharityDrop from '../models/CharityDrop.js';
import PointTransaction from '../models/PointTransaction.js';
import Settings from '../models/Settings.js';
import { ROLES, REPORT_STATUS, ITEM_STATUS, TX } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, pageMeta, skipFor, escapeRegex, sameId } from '../utils/http.js';
import { addHours } from '../utils/time.js';
import { applyTx } from '../services/ledger.service.js';
import { getSettings, updateSettings as saveSettings, setDoublePoints, isDoublePointsActive } from '../services/settings.service.js';
import { notify, notifyRole } from '../services/notification.service.js';

const countBy = async (Model, field) =>
  Object.fromEntries((await Model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }])).map((r) => [r._id ?? 'none', r.n]));

export async function overview(_req, res) {
  const s = await getSettings();
  const [users, reports, store, charity, cp, escrow, acp, txCount] = await Promise.all([
    countBy(User, 'role'),
    countBy(WasteReport, 'status'),
    countBy(StoreItem, 'status'),
    countBy(CharityDrop, 'status'),
    User.aggregate([{ $group: { _id: null, circulating: { $sum: '$cpBalance' }, lifetime: { $sum: '$lifetimeCp' }, acp: { $sum: '$acpEarned' } } }]),
    StoreItem.aggregate([{ $match: { status: ITEM_STATUS.RESERVED } }, { $group: { _id: null, held: { $sum: '$escrow.amount' }, deals: { $sum: 1 } } }]),
    PointTransaction.aggregate([{ $match: { type: TX.ACP_CONVERSION } }, { $group: { _id: null, cp: { $sum: '$amount' }, conversions: { $sum: 1 } } }]),
    PointTransaction.estimatedDocumentCount(),
  ]);
  send(res, {
    users,
    reports,
    store,
    charity,
    economy: {
      circulatingCp: cp[0]?.circulating ?? 0,
      lifetimeImpactCp: cp[0]?.lifetime ?? 0,
      totalAcpIssued: cp[0]?.acp ?? 0,
      cpBurnedForAcp: -(acp[0]?.cp ?? 0),
      acpConversions: acp[0]?.conversions ?? 0,
      escrowHeld: escrow[0]?.held ?? 0,
      openDeals: escrow[0]?.deals ?? 0,
      ledgerEntries: txCount,
    },
    events: { doublePointsActive: isDoublePointsActive(s), until: s.events?.doublePointsUntil ?? null, reason: s.events?.doublePointsReason ?? null },
    milestone: { current: s.charity.milestoneCurrent, target: s.charity.milestoneTarget, cycle: s.charity.milestoneCycle },
  });
}

export async function listUsers(req, res) {
  const { page, limit, q, role, branch } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (branch) filter.branch = branch;
  if (q) filter.$or = [{ name: { $regex: escapeRegex(q), $options: 'i' } }, { email: { $regex: escapeRegex(q), $options: 'i' } }];
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skipFor(page, limit)).limit(limit),
    User.countDocuments(filter),
  ]);
  send(res, items, 200, pageMeta(page, limit, total));
}

export async function updateRole(req, res) {
  const { role, branch } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  assert(!sameId(user, req.user._id), "You can't change your own role — ask another admin", 400);
  if (user.role === ROLES.ADMIN && role !== ROLES.ADMIN) {
    assert((await User.countDocuments({ role: ROLES.ADMIN, isActive: true })) > 1, 'At least one active admin must remain', 400);
  }
  const nextBranch = branch === undefined ? user.branch : branch;
  assert(role === ROLES.ADMIN || nextBranch, 'Students and incharges need a branch', 400);
  user.set({ role, branch: nextBranch ?? null });
  await user.save();
  await notify([user._id], { type: 'system', title: '🪪 Your role was updated', body: `You are now: ${role}${nextBranch ? ` (${nextBranch})` : ''}.` });
  send(res, user);
}

export async function setUserStatus(req, res) {
  assert(!sameId(req.params.id, req.user._id), "You can't suspend yourself", 400);
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { isActive: req.body.isActive } }, { new: true });
  if (!user) throw new AppError('User not found', 404);
  send(res, user);
}

export async function getSettingsAdmin(_req, res) {
  const doc = await Settings.findOne({ key: 'global' }).populate('changeLog.by', 'name email').lean();
  send(res, { ...(await getSettings()), changeLog: (doc?.changeLog ?? []).slice(-20).reverse() });
}

export async function updateSettings(req, res) {
  const s = await saveSettings(req.body, req.user._id);
  send(res, s);
}

export async function adjustPoints(req, res) {
  const { userId, amount, note } = req.body;
  const target = await User.findById(userId).select('role');
  if (!target) throw new AppError('User not found', 404);
  const { tx, balance } = await applyTx({ userId, amount, type: TX.ADMIN_ADJUSTMENT, note, createdBy: req.user._id, meta: { reason: note } });
  await notify([userId], { type: 'system', title: `🧾 CP adjustment: ${amount > 0 ? '+' : ''}${amount}`, body: note });
  send(res, { tx, balance }, 201);
}

export async function ledger(req, res) {
  const { page, limit, user, type, branch, from, to } = req.query;
  const filter = {};
  if (user) filter.user = user;
  if (type) filter.type = type;
  if (branch) filter.branch = branch;
  if (from || to) filter.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const [items, total] = await Promise.all([
    PointTransaction.find(filter)
      .sort({ seq: -1 })
      .skip(skipFor(page, limit))
      .limit(limit)
      .populate([{ path: 'user', select: 'name email branch' }, { path: 'createdBy', select: 'name role' }])
      .lean(),
    PointTransaction.countDocuments(filter),
  ]);
  send(res, items, 200, pageMeta(page, limit, total));
}

/** Recompute every HMAC and check the sequence has no gaps (detects edits & deletions done outside the API). */
export async function verifyLedger(_req, res) {
  let expected = 1;
  let count = 0;
  const gaps = [];
  const tampered = [];
  const cursor = PointTransaction.find().sort({ seq: 1 }).lean().cursor();
  for await (const tx of cursor) {
    count += 1;
    if (tx.seq !== expected) gaps.push({ expected, found: tx.seq });
    expected = tx.seq + 1;
    if (PointTransaction.computeHash(tx) !== tx.hash) tampered.push({ _id: tx._id, seq: tx.seq });
  }
  send(res, { ok: !gaps.length && !tampered.length, entries: count, lastSeq: expected - 1, gaps: gaps.slice(0, 50), tampered: tampered.slice(0, 50) });
}

/** Cached balances vs. ledger truth. */
export async function reconcile(_req, res) {
  const sums = await PointTransaction.aggregate([{ $group: { _id: '$user', ledger: { $sum: '$amount' } } }]);
  const map = new Map(sums.map((s) => [String(s._id), s.ledger]));
  const users = await User.find().select('name email cpBalance').lean();
  const mismatches = users
    .map((u) => ({ userId: u._id, name: u.name, email: u.email, cached: u.cpBalance, ledger: map.get(String(u._id)) ?? 0 }))
    .filter((r) => r.cached !== r.ledger);
  send(res, { ok: !mismatches.length, checked: users.length, mismatches });
}

export async function startDoublePoints(req, res) {
  const until = addHours(new Date(), req.body.hours);
  const s = await setDoublePoints(until, req.body.reason ?? 'Admin-triggered Double-Points');
  await notifyRole(ROLES.STUDENT, { type: 'milestone', title: '⚡ Campus Double-Points is LIVE', body: `2x CP on every activity for ${req.body.hours}h. Go touch (clean) grass.` });
  send(res, s.events);
}

export async function stopDoublePoints(_req, res) {
  const s = await setDoublePoints(null, null);
  send(res, s.events);
}

export async function flaggedReports(_req, res) {
  const reports = await WasteReport.find({ status: REPORT_STATUS.FLAGGED })
    .sort({ 'flag.at': -1 })
    .populate([{ path: 'reporter', select: 'name branch' }, { path: 'flag.flaggedBy', select: 'name role branch' }, { path: 'flag.duplicateOf', select: 'title status zone' }]);
  send(res, reports);
}
