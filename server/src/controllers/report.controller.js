import WasteReport from '../models/WasteReport.js';
import User from '../models/User.js';
import Squad from '../models/Squad.js';
import { ROLES, REPORT_STATUS, ACTIVE_REPORT_STATUSES, PRIORITY_KEY, KUDOS, TX, zoneName } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, pageMeta, skipFor, isStaff, sameId } from '../utils/http.js';
import { addMinutes } from '../utils/time.js';
import { generateCheckInCode, buildQrPayload, verifyQrPayload } from '../utils/qr.js';
import { fileUrl } from '../middleware/upload.js';
import { assertBranchAuthority } from '../middleware/auth.js';
import { getSettings } from '../services/settings.service.js';
import { earn, awardBadge, markComboActivity, checkMilestoneBadges } from '../services/gamification.service.js';
import { notify, notifyRole, notifyIncharges } from '../services/notification.service.js';

const POPULATE = [
  { path: 'reporter', select: 'name email branch avatar' },
  { path: 'squad.user', select: 'name email branch avatar' },
  { path: 'verifiedBy', select: 'name role' },
];

function shape(doc, viewerId) {
  const r = doc.toJSON();
  const reactions = r.reactions ?? [];
  r.reactionCounts = Object.fromEntries(KUDOS.map((k) => [k, reactions.filter((x) => x.type === k).length]));
  r.myReactions = viewerId ? reactions.filter((x) => sameId(x.user, viewerId)).map((x) => x.type) : [];
  const myEntry = viewerId ? (r.squad ?? []).find((m) => sameId(m.user, viewerId)) : null;
  r.isInSquad = Boolean(myEntry);
  r.myCheckInPass = myEntry?.checkInCode
    ? {
        code: myEntry.checkInCode,
        qrPayload: buildQrPayload(r._id, viewerId, myEntry.checkInCode),
        checkedInAt: myEntry.checkedInAt ?? null,
      }
    : null;
  r.checkedInCount = (r.squad ?? []).filter((m) => Boolean(m.checkedInAt)).length;
  // Hide other students' secret check-in codes from non-owners
  r.squad = (r.squad ?? []).map((m) => {
    const isMe = viewerId && sameId(m.user, viewerId);
    const { checkInCode, ...safe } = m;
    return isMe ? { ...safe, checkInCode } : safe;
  });
  delete r.reactions;
  return r;
}

async function loadReport(id, select) {
  const q = WasteReport.findById(id);
  if (select) q.select(select);
  const report = await q;
  if (!report) throw new AppError('Report not found', 404);
  return report;
}

async function findBlockingSos(branch) {
  const now = new Date();
  const filter = {
    isSos: true,
    expiresAt: { $gt: now },
    status: { $in: ACTIVE_REPORT_STATUSES },
  };
  if (branch) {
    filter.$or = [{ branch }, { branch: null }];
  }
  return WasteReport.findOne(filter).select('title branch expiresAt').lean();
}

export async function createReport(req, res) {
  assert(req.file && req.file.buffer?.length > 0, 'A real photo of the waste spot is mandatory 📸');
  const s = await getSettings();
  const recent = await WasteReport.countDocuments({ reporter: req.user._id, createdAt: { $gte: new Date(Date.now() - 3_600_000) } });
  if (recent >= s.limits.reportsPerHour) throw new AppError(`Whoa, eco-warrior — max ${s.limits.reportsPerHour} reports per hour 🐢`, 429);

  const now = new Date();
  const wantsSos = req.body.priority === 'Urgent Hazard';

  // ALL newly reported waste spots enter awaiting_approval until Campus Admin approves & publishes them
  const report = await WasteReport.create({
    ...req.body,
    reporter: req.user._id,
    branch: req.user.branch ?? null,
    photo: fileUrl(req.file),
    status: REPORT_STATUS.AWAITING_APPROVAL,
    isSos: false,
    maxSquadSize: wantsSos ? s.sos.maxResponders : s.squadMaxSize,
  });
  await User.updateOne({ _id: req.user._id }, { $inc: { 'stats.reports': 1 } });

  await notifyRole(ROLES.ADMIN, {
    type: 'verification',
    title: '📋 New waste spot awaiting approval',
    body: `${req.user.name} (${req.user.branch || 'Campus'}) reported "${report.title}" @ ${zoneName(report.zone)}. Review in Approvals Hub.`,
    refId: report._id,
    refModel: 'WasteReport',
  });
  await report.populate(POPULATE);
  send(res, shape(report, req.user._id), 201);
}

/** Admin approves or rejects a newly reported waste spot before it goes live to students & branch incharges. */
export async function approveSpot(req, res) {
  const { approve, note } = req.body;
  const s = await getSettings();
  const report = await loadReport(req.params.id);
  assert(report.status === REPORT_STATUS.AWAITING_APPROVAL, 'This spot report has already been reviewed', 409);

  if (!approve) {
    report.set({
      status: REPORT_STATUS.REJECTED,
      verificationNote: note ?? 'Spot report not approved by Admin',
    });
    await report.save();
    await notify([report.reporter], {
      type: 'verification',
      title: '🙅 Waste spot not approved',
      body: note ?? `Your report "${report.title}" was not published. Ensure the photo & zone are clear.`,
      refId: report._id,
      refModel: 'WasteReport',
    });
    return send(res, shape(await report.populate(POPULATE), req.user._id));
  }

  const now = new Date();
  let sosActivated = false;
  let sosSkippedReason = null;

  if (report.priority === 'Urgent Hazard') {
    const blocking = await findBlockingSos(report.branch);
    if (!blocking) {
      sosActivated = true;
      report.set({
        isSos: true,
        sosStartedAt: now,
        sosTriggeredBy: req.user._id,
        expiresAt: addMinutes(now, s.sos.windowMinutes),
        maxSquadSize: Math.max(report.maxSquadSize || 0, s.sos.maxResponders),
      });
    } else {
      const minsLeft = Math.max(1, Math.ceil((new Date(blocking.expiresAt) - now) / 60000));
      sosSkippedReason = `Published as open spot (an active SOS already has ${minsLeft}m left)`;
      report.set({ isSos: false });
    }
  }

  report.set({
    status: REPORT_STATUS.OPEN,
    verificationNote: note ?? 'Spot approved & published by Admin',
  });
  await report.save();

  await notify([report.reporter], {
    type: 'verification',
    title: sosActivated ? '🚨 Spot approved & 2x SOS LIVE!' : '✅ Waste spot approved & published!',
    body: `"${report.title}" is now visible to students & branch incharges for cleanup.`,
    refId: report._id,
    refModel: 'WasteReport',
  });

  if (sosActivated) {
    await notifyRole(
      ROLES.STUDENT,
      {
        type: 'sos',
        title: '🚨 SOS bounty just dropped',
        body: `${report.title} @ ${zoneName(report.zone)} — first ${report.maxSquadSize} to lock in & clear it in ${s.sos.windowMinutes} min get ${s.cp.sosMultiplier}x CP.`,
        refId: report._id,
        refModel: 'WasteReport',
      },
      { excludeIds: [report.reporter] },
    );
  }

  const out = shape(await report.populate(POPULATE), req.user._id);
  send(res, { ...out, sosActivated, sosSkippedReason });
}

export async function listReports(req, res) {
  const { page, limit, status, zone, priority, branch, mine } = req.query;
  const hidden = [REPORT_STATUS.AWAITING_APPROVAL, REPORT_STATUS.REJECTED, REPORT_STATUS.FLAGGED, REPORT_STATUS.REMOVED];
  const filter = {};
  if (status) {
    if (status === REPORT_STATUS.AWAITING_APPROVAL || status === REPORT_STATUS.REJECTED) {
      if (!mine) assert(req.user.role === ROLES.ADMIN, 'Only campus admins can review unapproved spot reports', 403);
    } else if (hidden.includes(status)) {
      assert(isStaff(req.user), 'Only staff can browse moderated reports', 403);
      if (req.user.role === ROLES.INCHARGE) filter.branch = req.user.branch;
    }
    filter.status = status;
  } else if (!mine) {
    filter.status = { $nin: hidden };
  } else {
    filter.status = { $ne: REPORT_STATUS.REMOVED };
  }
  if (zone) filter.zone = zone;
  if (priority) filter.priority = priority;
  if (branch && !filter.branch) filter.branch = branch;
  if (mine) filter.$or = [{ reporter: req.user._id }, { 'squad.user': req.user._id }];

  const [items, total] = await Promise.all([
    WasteReport.find(filter).sort({ createdAt: -1 }).skip(skipFor(page, limit)).limit(limit).populate(POPULATE),
    WasteReport.countDocuments(filter),
  ]);
  send(res, items.map((r) => shape(r, req.user._id)), 200, pageMeta(page, limit, total));
}

export async function activeSos(req, res) {
  const reports = await WasteReport.find({ isSos: true, expiresAt: { $gt: new Date() }, status: { $in: ACTIVE_REPORT_STATUSES } })
    .sort({ expiresAt: 1 })
    .populate(POPULATE);
  send(res, reports.map((r) => shape(r, req.user._id)));
}

export async function glowUpFeed(req, res) {
  const { page, limit, zone, branch } = req.query;
  const filter = { status: REPORT_STATUS.VERIFIED, proofPhoto: { $ne: null } };
  if (zone) filter.zone = zone;
  if (branch) filter.resolvedByBranch = branch;
  const [items, total] = await Promise.all([
    WasteReport.find(filter).sort({ verifiedAt: -1 }).skip(skipFor(page, limit)).limit(limit).populate(POPULATE),
    WasteReport.countDocuments(filter),
  ]);
  send(res, items.map((r) => shape(r, req.user._id)), 200, pageMeta(page, limit, total));
}

export async function getReport(req, res) {
  const report = await WasteReport.findById(req.params.id).populate([...POPULATE, { path: 'flag.flaggedBy', select: 'name role' }]);
  if (!report || (report.status === REPORT_STATUS.REMOVED && req.user.role !== ROLES.ADMIN)) throw new AppError('Report not found', 404);
  send(res, shape(report, req.user._id));
}

export async function joinSquad(req, res) {
  const s = await getSettings();
  const uid = req.user._id;
  const report = await loadReport(req.params.id, 'status isSos expiresAt maxSquadSize squad squadRef');
  assert(ACTIVE_REPORT_STATUSES.includes(report.status), 'This cleanup is not taking volunteers right now', 409);
  assert(!report.squad.some((m) => sameId(m.user, uid)), 'You are already locked in 🔒', 409);

  // If student selected a registered Cleanup Squad (or belongs to one), link it so team cleanups elevate the squad!
  let squadDoc = null;
  if (req.body.squadId) {
    squadDoc = await Squad.findOne({ _id: req.body.squadId, 'members.user': uid }).select('name');
  } else {
    squadDoc = await Squad.findOne({ 'members.user': uid }).sort({ 'stats.totalCp': -1 }).select('name');
  }

  const checkInCode = generateCheckInCode();
  const live = report.isSos && report.expiresAt > new Date();
  const cap = live ? report.maxSquadSize : Math.max(report.maxSquadSize, s.squadMaxSize);
  const updated = await WasteReport.findOneAndUpdate(
    { _id: report._id, status: { $in: ACTIVE_REPORT_STATUSES }, 'squad.user': { $ne: uid }, [`squad.${cap - 1}`]: { $exists: false } },
    { $push: { squad: { user: uid, joinedAt: new Date(), isLeader: false, checkInCode } }, $set: { status: REPORT_STATUS.IN_PROGRESS, maxSquadSize: cap } },
    { new: true },
  );
  if (!updated) throw new AppError(live ? 'SOS squad is full — the clutch slots got sniped ⚡' : 'Squad is full', 409);

  if (sameId(updated.squad[0].user, uid) && !updated.squad.some((m) => m.isLeader)) {
    await WasteReport.updateOne(
      { _id: report._id, 'squad.0.user': uid },
      {
        $set: {
          'squad.0.isLeader': true,
          squadName: squadDoc?.name || req.body.squadName || `${req.user.name.split(' ')[0]}'s Crew`,
          ...(squadDoc ? { squadRef: squadDoc._id } : {}),
        },
      },
    );
  } else if (squadDoc && !updated.squadRef) {
    await WasteReport.updateOne({ _id: report._id }, { $set: { squadRef: squadDoc._id, squadName: squadDoc.name } });
  }
  const fresh = await WasteReport.findById(report._id).populate(POPULATE);
  send(res, shape(fresh, uid));
}

/** Organizer / Branch Incharge scans or enters a volunteer's QR Check-In Pass on-site to verify physical presence. */
export async function checkInVolunteer(req, res) {
  const { code } = req.body;
  const report = await loadReport(req.params.id);
  assert([REPORT_STATUS.IN_PROGRESS, REPORT_STATUS.PENDING].includes(report.status), 'Check-in is only open for active or pending cleanups', 409);
  assertBranchAuthority(req.user, [report.branch, report.resolvedByBranch]);

  const member = report.squad.find((m) => verifyQrPayload(code, report._id, m.user, m.checkInCode));
  assert(member, 'Invalid QR / check-in code — ask the student to open their Event QR Pass', 400);

  if (!member.checkedInAt) {
    member.checkedInAt = new Date();
    member.checkedInBy = req.user._id;
    await report.save();
    await notify([member.user], {
      type: 'verification',
      title: '✅ On-site QR Check-In confirmed!',
      body: `Verified on-site for "${report.title}". Your attendance proof is locked in.`,
      refId: report._id,
      refModel: 'WasteReport',
    });
  }
  const fresh = await WasteReport.findById(report._id).populate(POPULATE);
  send(res, { checkedInUserId: member.user, report: shape(fresh, req.user._id) });
}

export async function leaveSquad(req, res) {
  const uid = req.user._id;
  const report = await loadReport(req.params.id, 'status squad');
  assert(report.status === REPORT_STATUS.IN_PROGRESS, 'You can only bail before proof is submitted', 409);
  const member = report.squad.find((m) => sameId(m.user, uid));
  assert(member, 'You are not in this squad', 400);

  const remaining = report.squad.filter((m) => !sameId(m.user, uid));
  if (member.isLeader && remaining.length) remaining[0].isLeader = true;
  const update = remaining.length
    ? { $set: { squad: remaining } }
    : { $set: { squad: [], status: REPORT_STATUS.OPEN }, $unset: { squadName: 1 } };
  await WasteReport.updateOne({ _id: report._id, status: REPORT_STATUS.IN_PROGRESS }, update);
  const fresh = await WasteReport.findById(report._id).populate(POPULATE);
  send(res, shape(fresh, uid));
}

export async function submitProof(req, res) {
  assert(req.file && req.file.buffer?.length > 0, 'An after-cleanup photo is mandatory for verification 📸');
  const uid = req.user._id;
  const report = await loadReport(req.params.id);
  assert(report.status === REPORT_STATUS.IN_PROGRESS, 'Proof can only be submitted for an active cleanup', 409);
  assert(report.squad.some((m) => sameId(m.user, uid)), 'Only squad members can submit proof', 403);

  const leader = report.squad.find((m) => m.isLeader) ?? report.squad[0];
  const leaderDoc = await User.findById(leader.user).select('branch').lean();
  const now = new Date();
  const updated = await WasteReport.findOneAndUpdate(
    { _id: report._id, status: REPORT_STATUS.IN_PROGRESS },
    {
      $set: {
        status: REPORT_STATUS.PENDING,
        proofPhoto: fileUrl(req.file),
        proofNote: req.body.note,
        proofSubmittedAt: now,
        proofSubmittedBy: uid,
        completedBeforeExpiry: Boolean(report.isSos && report.expiresAt && now <= report.expiresAt),
        resolvedByBranch: leaderDoc?.branch ?? null,
      },
    },
    { new: true },
  ).populate(POPULATE);
  assert(updated, 'Someone already submitted proof', 409);

  await notifyIncharges([updated.branch, updated.resolvedByBranch], {
    type: 'verification',
    title: '🧹 Cleanup awaiting your co-sign',
    body: `${updated.squadName ?? 'A squad'} cleared "${updated.title}". Check the before/after.`,
    refId: updated._id,
    refModel: 'WasteReport',
  });
  send(res, shape(updated, uid));
}

export async function verifyCleanup(req, res) {
  const { approve, note } = req.body;
  const report = await loadReport(req.params.id);
  assert(report.status === REPORT_STATUS.PENDING, 'Nothing to verify here', 409);
  assertBranchAuthority(req.user, [report.branch, report.resolvedByBranch]);
  assert(!report.squad.some((m) => sameId(m.user, req.user._id)), "You can't verify your own cleanup 🙃", 403);
  assert(!sameId(report.reporter, req.user._id) || req.user.role === ROLES.ADMIN, "Anti-bias guard: you can't verify a report you created yourself 🛡️", 403);

  const squadIds = report.squad.map((m) => m.user);
  if (!approve) {
    await WasteReport.updateOne(
      { _id: report._id, status: REPORT_STATUS.PENDING },
      { $set: { status: REPORT_STATUS.IN_PROGRESS, proofPhoto: null, proofSubmittedAt: null, verificationNote: note ?? 'Proof rejected' } },
    );
    await notify(squadIds, {
      type: 'verification',
      title: '🔁 Proof needs a redo',
      body: note ?? 'The after-photo did not quite convince the verifier. Snap a clearer one!',
      refId: report._id,
      refModel: 'WasteReport',
    });
    return send(res, shape(await WasteReport.findById(report._id).populate(POPULATE), req.user._id));
  }

  const claimed = await WasteReport.findOneAndUpdate(
    { _id: report._id, status: REPORT_STATUS.PENDING },
    { $set: { status: REPORT_STATUS.VERIFIED, verifiedBy: req.user._id, verifiedAt: new Date(), verificationNote: note } },
    { new: true },
  );
  assert(claimed, 'Already verified by someone else', 409);

  const s = await getSettings();
  const base = s.cp.cleanupBase[PRIORITY_KEY[report.priority]];
  const sosClutch = report.isSos && report.completedBeforeExpiry;
  const teamSynergy = report.squad.length >= 2;
  const extra = [
    ...(sosClutch ? [{ label: 'Nick-of-Time SOS', factor: s.cp.sosMultiplier }] : []),
    ...(teamSynergy ? [{ label: 'Squad Teamwork Boost', factor: 1.15 }] : []),
  ];
  const squad = report.squad.map((m) => m.toObject());
  let total = 0;

  for (const member of squad) {
    const { amount } = await earn(member.user, base, {
      type: TX.CLEANUP_REWARD,
      refId: report._id,
      refModel: 'WasteReport',
      note: `${sosClutch ? 'SOS clutch' : teamSynergy ? 'Squad cleanup' : 'Cleanup'}: ${report.title}`,
      createdBy: req.user._id,
      extraMultipliers: extra,
    });
    member.cpAwarded = amount;
    total += amount;
    await User.updateOne({ _id: member.user }, { $inc: { 'stats.cleanups': 1, ...(sosClutch ? { 'stats.sosResponses': 1 } : {}) } });
    if (sosClutch) await awardBadge(member.user, 'first_responder');
    await markComboActivity(member.user, 'cleanup');
    await checkMilestoneBadges(member.user);
  }

  // Elevate registered Cleanup Squads when their team cleans together!
  if (report.squadRef) {
    await Squad.updateOne(
      { _id: report.squadRef },
      { $inc: { 'stats.cleanups': 1, 'stats.totalCp': total, ...(sosClutch ? { 'stats.sosClutches': 1 } : {}) } },
    );
  }

  const reporter = await User.findById(report.reporter).select('role').lean();
  if (reporter?.role === ROLES.STUDENT && s.cp.reportReward > 0) {
    await earn(report.reporter, s.cp.reportReward, {
      type: TX.REPORT_REWARD,
      refId: report._id,
      refModel: 'WasteReport',
      note: `Spotted & reported: ${report.title}`,
      createdBy: req.user._id,
    });
  }

  await WasteReport.updateOne({ _id: report._id }, { $set: { squad, cpAwardedTotal: total } });
  await notify(squadIds, {
    type: 'verification',
    title: sosClutch ? '🚨 Nick of time! 2x CP + First Responder' : '✅ Cleanup verified — CP landed',
    body: `"${report.title}" is officially glowed-up. Check the feed for kudos.`,
    refId: report._id,
    refModel: 'WasteReport',
  });
  send(res, shape(await WasteReport.findById(report._id).populate(POPULATE), req.user._id));
}

export async function triggerSos(req, res) {
  const s = await getSettings();
  const report = await loadReport(req.params.id);
  assert(ACTIVE_REPORT_STATUSES.includes(report.status), 'Only approved open/in-progress reports can go SOS', 409);
  assertBranchAuthority(req.user, [report.branch]);

  const now = new Date();
  const branch = req.user.role === ROLES.INCHARGE ? req.user.branch : report.branch;
  const blocking = await findBlockingSos(branch);
  if (blocking) {
    const minsLeft = Math.max(1, Math.ceil((new Date(blocking.expiresAt) - now) / 60000));
    throw new AppError(
      `SOS already active for ${blocking.branch || 'campus'} ("${blocking.title}" — ${minsLeft}m remaining). Wait until the timer ends before triggering another SOS 🚨`,
      409,
    );
  }

  report.set({
    isSos: true,
    priority: 'Urgent Hazard',
    sosStartedAt: now,
    sosTriggeredBy: req.user._id,
    expiresAt: addMinutes(now, s.sos.windowMinutes),
    maxSquadSize: Math.max(report.squad.length, s.sos.maxResponders),
  });
  await report.save();

  await notifyRole(
    ROLES.STUDENT,
    {
      type: 'sos',
      title: `🚨 ${branch ?? 'Campus'} SOS call`,
      body: `${report.title} @ ${zoneName(report.zone)} — ${s.sos.windowMinutes} min on the clock, ${s.cp.sosMultiplier}x CP for the first ${report.maxSquadSize}.`,
      refId: report._id,
      refModel: 'WasteReport',
    },
    branch ? { branch } : {},
  );
  send(res, shape(await report.populate(POPULATE), req.user._id));
}

export async function flagReport(req, res) {
  const report = await loadReport(req.params.id);
  assertBranchAuthority(req.user, [report.branch, report.resolvedByBranch]);
  assert(report.status !== REPORT_STATUS.REMOVED, 'Report already removed', 409);
  assert(report.status !== REPORT_STATUS.VERIFIED || req.user.role === ROLES.ADMIN, 'Verified reports can only be moderated by an admin', 403);
  if (req.body.duplicateOf) assert(await WasteReport.exists({ _id: req.body.duplicateOf }), 'Original report not found', 404);

  report.set({
    status: REPORT_STATUS.FLAGGED,
    flag: { flaggedBy: req.user._id, reason: req.body.reason, duplicateOf: req.body.duplicateOf ?? null, at: new Date() },
  });
  await report.save();
  await notify([report.reporter], {
    type: 'system',
    title: '🚩 Your report was flagged',
    body: `Reason: ${req.body.reason}`,
    refId: report._id,
    refModel: 'WasteReport',
  });
  send(res, shape(await report.populate(POPULATE), req.user._id));
}

export async function moderateReport(req, res) {
  const report = await loadReport(req.params.id);
  if (req.body.action === 'remove') {
    report.status = REPORT_STATUS.REMOVED;
  } else {
    assert(report.status === REPORT_STATUS.FLAGGED, 'Only flagged reports can be restored', 409);
    report.status = report.squad.length ? REPORT_STATUS.IN_PROGRESS : REPORT_STATUS.OPEN;
    report.flag = undefined;
  }
  await report.save();
  send(res, shape(await report.populate(POPULATE), req.user._id));
}

export async function reactToReport(req, res) {
  const uid = req.user._id;
  const { type } = req.body;
  const report = await loadReport(req.params.id, 'status reactions');
  assert(report.status === REPORT_STATUS.VERIFIED, 'Kudos unlock once the glow-up is verified ✨', 409);

  const has = report.reactions.some((r) => sameId(r.user, uid) && r.type === type);
  const update = has ? { $pull: { reactions: { user: uid, type } } } : { $push: { reactions: { user: uid, type, at: new Date() } } };
  const filter = has ? { _id: report._id } : { _id: report._id, reactions: { $not: { $elemMatch: { user: uid, type } } } };
  await WasteReport.updateOne(filter, update);

  const fresh = await WasteReport.findById(report._id).select('reactions').lean();
  send(res, {
    reacted: !has,
    reactionCounts: Object.fromEntries(KUDOS.map((k) => [k, fresh.reactions.filter((r) => r.type === k).length])),
    myReactions: fresh.reactions.filter((r) => sameId(r.user, uid)).map((r) => r.type),
  });
}
