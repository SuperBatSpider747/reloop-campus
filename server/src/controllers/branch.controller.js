import User from '../models/User.js';
import WasteReport from '../models/WasteReport.js';
import CharityDrop from '../models/CharityDrop.js';
import PointTransaction from '../models/PointTransaction.js';
import { ROLES, REPORT_STATUS, ACTIVE_REPORT_STATUSES, CHARITY_STATUS, IMPACT_TX_TYPES, branchInfo } from '../config/constants.js';
import { assert } from '../utils/AppError.js';
import { send } from '../utils/http.js';
import { computeAura } from '../utils/aura.js';
import { daysAgo } from '../utils/time.js';
import { computeTurf } from '../services/turf.service.js';

function resolveBranch(req) {
  if (req.user.role === ROLES.INCHARGE) return req.user.branch;
  assert(req.query.branch, 'Admins: pass ?branch=CSE (or any branch code)', 400);
  return req.query.branch;
}

const REPORT_POP = [{ path: 'reporter', select: 'name branch avatar' }, { path: 'squad.user', select: 'name branch avatar' }];

export async function dashboard(req, res) {
  const branch = resolveBranch(req);
  const now = new Date();
  const scope = { $or: [{ branch }, { resolvedByBranch: branch }] };

  const [pendingCleanups, pendingCharity, liveSos, statusCounts, flagged, members, activeIds, trend, topMembers, turf] = await Promise.all([
    WasteReport.find({ status: REPORT_STATUS.PENDING, ...scope }).sort({ proofSubmittedAt: 1 }).populate(REPORT_POP),
    CharityDrop.find({ status: CHARITY_STATUS.LOGGED, donorBranch: branch }).sort({ createdAt: 1 }).populate('donor', 'name avatar'),
    WasteReport.find({ branch, isSos: true, expiresAt: { $gt: now }, status: { $in: ACTIVE_REPORT_STATUSES } }).populate(REPORT_POP),
    WasteReport.aggregate([{ $match: { branch } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    WasteReport.countDocuments({ branch, status: REPORT_STATUS.FLAGGED }),
    User.countDocuments({ branch, role: ROLES.STUDENT, isActive: true }),
    PointTransaction.distinct('user', { branch, type: { $in: IMPACT_TX_TYPES }, createdAt: { $gte: daysAgo(30) } }),
    PointTransaction.aggregate([
      { $match: { branch, type: { $in: IMPACT_TX_TYPES }, amount: { $gt: 0 }, createdAt: { $gte: daysAgo(56) } } },
      { $group: { _id: '$weekKey', cp: { $sum: '$amount' }, actions: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    PointTransaction.aggregate([
      { $match: { branch, type: { $in: IMPACT_TX_TYPES }, amount: { $gt: 0 }, createdAt: { $gte: daysAgo(30) } } },
      { $group: { _id: '$user', score: { $sum: '$amount' } } },
      { $sort: { score: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
    ]),
    computeTurf(),
  ]);

  send(res, {
    branch: branchInfo(branch),
    queue: { pendingCleanups, pendingCharity, liveSos },
    stats: {
      members,
      activeMembers30d: activeIds.length,
      participationPct: members ? Math.round((activeIds.length / members) * 100) : 0,
      reportsByStatus: Object.fromEntries(statusCounts.map((r) => [r._id, r.n])),
      flagged,
    },
    weeklyTrend: trend.map((t) => ({ week: t._id, cp: t.cp, actions: t.actions })),
    topMembers: topMembers.map((t) => ({ userId: t._id, name: t.u.name, avatar: t.u.avatar, score: t.score, auraTitle: computeAura(t.u.badges, t.u.activeTitle).auraTitle })),
    turf: turf.map((z) => ({ id: z.id, name: z.name, owner: z.owner?.code ?? null, ours: z.owner?.code === branch, standings: z.standings, contested: z.contested })),
  });
}

export async function members(req, res) {
  const branch = resolveBranch(req);
  const users = await User.find({ branch, role: ROLES.STUDENT })
    .select('name email avatar cpBalance lifetimeCp acpEarned streak stats badges activeTitle isActive createdAt')
    .sort({ lifetimeCp: -1 });
  send(res, users.map((u) => u.toJSON()));
}
