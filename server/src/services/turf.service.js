import WasteReport from '../models/WasteReport.js';
import { ZONES, REPORT_STATUS, branchInfo } from '../config/constants.js';

/** Branch Turf Wars: the branch with the most verified cleanups in a zone owns it (ties → first to get there). */
export async function computeTurf({ since } = {}) {
  const match = { status: REPORT_STATUS.VERIFIED, resolvedByBranch: { $ne: null } };
  if (since) match.verifiedAt = { $gte: since };
  const now = new Date();

  const [rows, open] = await Promise.all([
    WasteReport.aggregate([
      { $match: match },
      { $group: { _id: { zone: '$zone', branch: '$resolvedByBranch' }, resolved: { $sum: 1 }, firstAt: { $min: '$verifiedAt' } } },
    ]),
    WasteReport.aggregate([
      { $match: { status: { $in: [REPORT_STATUS.OPEN, REPORT_STATUS.IN_PROGRESS, REPORT_STATUS.PENDING] } } },
      {
        $group: {
          _id: '$zone',
          open: { $sum: 1 },
          liveSos: { $sum: { $cond: [{ $and: ['$isSos', { $gt: ['$expiresAt', now] }] }, 1, 0] } },
        },
      },
    ]),
  ]);

  return ZONES.map((zone) => {
    const standings = rows
      .filter((r) => r._id.zone === zone.id)
      .sort((a, b) => b.resolved - a.resolved || a.firstAt - b.firstAt)
      .map((r) => ({ branch: r._id.branch, color: branchInfo(r._id.branch)?.color, resolved: r.resolved }));
    const top = standings[0];
    const o = open.find((x) => x._id === zone.id);
    return {
      ...zone,
      owner: top ? { ...branchInfo(top.branch), resolved: top.resolved } : null,
      contested: standings.length > 1 && standings[0].resolved === standings[1].resolved,
      leadMargin: standings.length > 1 ? standings[0].resolved - standings[1].resolved : top?.resolved ?? 0,
      standings,
      totalResolved: standings.reduce((sum, r) => sum + r.resolved, 0),
      openIssues: o?.open ?? 0,
      liveSos: o?.liveSos ?? 0,
    };
  });
}
