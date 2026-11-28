import PointTransaction from '../models/PointTransaction.js';
import User from '../models/User.js';
import WasteReport from '../models/WasteReport.js';
import { BRANCHES, IMPACT_TX_TYPES, REPORT_STATUS, ROLES, branchInfo } from '../config/constants.js';
import { send } from '../utils/http.js';
import { computeAura } from '../utils/aura.js';
import { periodSince } from '../utils/time.js';
import { computeTurf } from '../services/turf.service.js';

const impactMatch = (period, branch) => {
  const since = periodSince(period);
  return {
    type: { $in: IMPACT_TX_TYPES },
    amount: { $gt: 0 },
    ...(since ? { createdAt: { $gte: since } } : {}),
    ...(branch ? { branch } : {}),
  };
};

const rank = (rows, key) => [...rows].sort((a, b) => b[key] - a[key] || a.code.localeCompare(b.code)).map((r, i) => ({ ...r, rank: i + 1 }));

export async function branches(req, res) {
  const { period } = req.query;
  const since = periodSince(period);
  const [impact, members, resolved, turf] = await Promise.all([
    PointTransaction.aggregate([
      { $match: impactMatch(period) },
      { $group: { _id: '$branch', totalImpact: { $sum: '$amount' }, users: { $addToSet: '$user' } } },
      { $project: { totalImpact: 1, activeMembers: { $size: '$users' } } },
    ]),
    User.aggregate([{ $match: { role: ROLES.STUDENT, isActive: true } }, { $group: { _id: '$branch', members: { $sum: 1 } } }]),
    WasteReport.aggregate([
      { $match: { status: REPORT_STATUS.VERIFIED, ...(since ? { verifiedAt: { $gte: since } } : {}) } },
      { $group: { _id: '$resolvedByBranch', resolved: { $sum: 1 }, sosClutches: { $sum: { $cond: ['$completedBeforeExpiry', 1, 0] } } } },
    ]),
    computeTurf({ since }),
  ]);

  const rows = BRANCHES.map((b) => {
    const i = impact.find((x) => x._id === b.code);
    const m = members.find((x) => x._id === b.code)?.members ?? 0;
    const r = resolved.find((x) => x._id === b.code);
    const activeMembers = i?.activeMembers ?? 0;
    const totalImpact = i?.totalImpact ?? 0;
    return {
      ...b,
      members: m,
      activeMembers,
      participationPct: m ? Math.round((activeMembers / m) * 100) : 0,
      totalImpact,
      perCapitaActiveScore: activeMembers ? Math.round(totalImpact / activeMembers) : 0,
      resolvedIssues: r?.resolved ?? 0,
      sosClutches: r?.sosClutches ?? 0,
      zonesOwned: turf.filter((z) => z.owner?.code === b.code).map((z) => z.id),
    };
  });

  send(res, { period, byTotalImpact: rank(rows, 'totalImpact'), byPerCapita: rank(rows, 'perCapitaActiveScore') });
}

export async function individuals(req, res) {
  const { period, branch, limit } = req.query;
  const match = impactMatch(period, branch);
  const rows = await PointTransaction.aggregate([
    { $match: match },
    { $group: { _id: '$user', score: { $sum: '$amount' }, actions: { $sum: 1 } } },
    { $sort: { score: -1, _id: 1 } },
    { $limit: limit },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
    { $unwind: '$u' },
    { $match: { 'u.isActive': true } },
  ]);

  const board = rows.map((r, i) => ({
    rank: i + 1,
    userId: r._id,
    name: r.u.name,
    branch: r.u.branch,
    branchColor: branchInfo(r.u.branch)?.color,
    avatar: r.u.avatar,
    score: r.score,
    actions: r.actions,
    streak: r.u.streak?.current ?? 0,
    badges: (r.u.badges ?? []).map((b) => b.key),
    auraTitle: computeAura(r.u.badges, r.u.activeTitle).auraTitle,
  }));

  let me = board.find((b) => String(b.userId) === String(req.user._id)) ?? null;
  if (!me && req.user.role === ROLES.STUDENT) {
    const [mine] = await PointTransaction.aggregate([{ $match: { ...match, user: req.user._id } }, { $group: { _id: null, score: { $sum: '$amount' } } }]);
    const score = mine?.score ?? 0;
    const [ahead] = await PointTransaction.aggregate([
      { $match: match },
      { $group: { _id: '$user', score: { $sum: '$amount' } } },
      { $match: { score: { $gt: score } } },
      { $count: 'n' },
    ]);
    me = { rank: (ahead?.n ?? 0) + 1, userId: req.user._id, name: req.user.name, branch: req.user.branch, score };
  }
  send(res, { period, branch: branch ?? null, podium: board.slice(0, 3), board, me });
}

export async function squads(req, res) {
  const { period, limit } = req.query;
  const since = periodSince(period);
  const rows = await WasteReport.aggregate([
    { $match: { status: REPORT_STATUS.VERIFIED, squadName: { $nin: [null, ''] }, ...(since ? { verifiedAt: { $gte: since } } : {}) } },
    { $sort: { verifiedAt: 1 } },
    {
      $group: {
        _id: '$squadName',
        cleanups: { $sum: 1 },
        cpEarned: { $sum: '$cpAwardedTotal' },
        sosClutches: { $sum: { $cond: ['$completedBeforeExpiry', 1, 0] } },
        branch: { $last: '$resolvedByBranch' },
        members: { $push: '$squad.user' },
        zones: { $addToSet: '$zone' },
        lastCleanupAt: { $last: '$verifiedAt' },
      },
    },
    {
      $project: {
        cleanups: 1,
        cpEarned: 1,
        sosClutches: 1,
        branch: 1,
        zones: 1,
        lastCleanupAt: 1,
        memberCount: { $size: { $reduce: { input: '$members', initialValue: [], in: { $setUnion: ['$$value', '$$this'] } } } },
      },
    },
    { $sort: { cpEarned: -1, cleanups: -1 } },
    { $limit: limit },
  ]);
  send(res, { period, board: rows.map((r, i) => ({ rank: i + 1, squadName: r._id, ...r, _id: undefined, branchColor: branchInfo(r.branch)?.color })) });
}

export async function turf(req, res) {
  const zones = await computeTurf({ since: periodSince(req.query.period) });
  const owners = BRANCHES.map((b) => ({ ...b, zones: zones.filter((z) => z.owner?.code === b.code).length })).sort((a, b) => b.zones - a.zones);
  send(res, { period: req.query.period, zones, owners });
}
