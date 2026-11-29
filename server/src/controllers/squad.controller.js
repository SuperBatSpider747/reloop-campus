import Squad from '../models/Squad.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, sameId } from '../utils/http.js';
import { notify } from '../services/notification.service.js';

const POP = [
  { path: 'leader', select: 'name branch avatar' },
  { path: 'members.user', select: 'name branch avatar stats' },
  { path: 'applications.user', select: 'name branch avatar' },
];

function shape(doc, viewerId) {
  const s = doc.toJSON();
  const isMember = viewerId ? (s.members || []).some((m) => sameId(m.user, viewerId)) : false;
  const isLeader = viewerId ? sameId(s.leader, viewerId) : false;
  const myApp = viewerId ? (s.applications || []).find((a) => sameId(a.user, viewerId)) : null;
  const pendingApps = (s.applications || []).filter((a) => a.status === 'pending');
  return {
    ...s,
    memberCount: s.members?.length ?? 0,
    isMember,
    isLeader,
    myApplicationStatus: myApp?.status ?? null,
    pendingCount: pendingApps.length,
    applications: isLeader ? pendingApps : [],
  };
}

export async function listSquads(req, res) {
  const squads = await Squad.find().sort({ 'stats.totalCp': -1, 'stats.cleanups': -1, createdAt: -1 }).populate(POP);
  send(res, squads.map((s) => shape(s, req.user._id)));
}

export async function mySquads(req, res) {
  const squads = await Squad.find({ 'members.user': req.user._id }).sort({ 'stats.totalCp': -1 }).populate(POP);
  send(res, squads.map((s) => shape(s, req.user._id)));
}

export async function createSquad(req, res) {
  const uid = req.user._id;
  const current = await Squad.findOne({ 'members.user': uid }).select('name');
  assert(!current, `You can only be in 1 Cleanup Squad at a time — leave "${current?.name}" first to start a new one 🌿`, 409);

  const { name, tagline, emblem, accentColor, homeZone, isOpen, maxMembers } = req.body;
  const existing = await Squad.exists({ name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } });
  assert(!existing, 'A squad with that name already exists — try another botanical name 🌿', 409);

  const squad = await Squad.create({
    name,
    tagline,
    emblem: emblem || '🌿',
    accentColor: accentColor || '#16A34A',
    homeZone: homeZone || null,
    isOpen: isOpen ?? true,
    maxMembers: Math.min(10, maxMembers ?? 10),
    leader: uid,
    members: [{ user: uid, role: 'leader', joinedAt: new Date() }],
  });

  // Withdraw any stale pending applications to other squads
  await Squad.updateMany(
    { _id: { $ne: squad._id }, 'applications.user': uid },
    { $pull: { applications: { user: uid, status: 'pending' } } },
  );

  await squad.populate(POP);
  send(res, shape(squad, uid), 201);
}

export async function applyOrJoin(req, res) {
  const uid = req.user._id;
  const current = await Squad.findOne({ 'members.user': uid }).select('name');
  assert(!current, `You can only belong to 1 Cleanup Squad at a time (currently in "${current?.name}"). Leave it first to switch 🌿`, 409);

  const squad = await Squad.findById(req.params.id);
  if (!squad) throw new AppError('Squad not found', 404);
  assert(squad.members.length < Math.min(10, squad.maxMembers || 10), 'This squad is currently full (10/10)', 409);

  if (squad.isOpen) {
    squad.members.push({ user: uid, role: 'member', joinedAt: new Date() });
    squad.applications = squad.applications.filter((a) => !sameId(a.user, uid));
    await squad.save();

    // Clear pending applications on any other squads
    await Squad.updateMany(
      { _id: { $ne: squad._id }, 'applications.user': uid },
      { $pull: { applications: { user: uid, status: 'pending' } } },
    );

    await notify([squad.leader], {
      type: 'system',
      title: `🌻 ${req.user.name} joined ${squad.name}!`,
      body: 'Your cleanup squad just grew stronger — clean together for the +15% Team Synergy boost.',
    });
    await squad.populate(POP);
    return send(res, { joined: true, squad: shape(squad, uid) });
  }

  const alreadyPending = squad.applications.some((a) => sameId(a.user, uid) && a.status === 'pending');
  assert(!alreadyPending, 'Your application is already awaiting review 🌼', 409);
  squad.applications = squad.applications.filter((a) => !sameId(a.user, uid));
  squad.applications.push({ user: uid, message: req.body.message || '', status: 'pending', appliedAt: new Date() });
  await squad.save();

  await notify([squad.leader], {
    type: 'system',
    title: `🌱 New application for ${squad.name}`,
    body: `${req.user.name} (${req.user.branch || 'Campus'}) wants to join your squad!`,
  });
  await squad.populate(POP);
  send(res, { joined: false, applied: true, squad: shape(squad, uid) });
}

export async function reviewApplication(req, res) {
  const { applicantId, approve } = req.body;
  const squad = await Squad.findById(req.params.id);
  if (!squad) throw new AppError('Squad not found', 404);
  assert(sameId(squad.leader, req.user._id) || req.user.role === 'admin', 'Only the squad leader can review applications', 403);

  const app = squad.applications.find((a) => sameId(a.user, applicantId) && a.status === 'pending');
  if (!app) throw new AppError('Pending application not found', 404);

  if (approve) {
    const alreadyElsewhere = await Squad.findOne({ _id: { $ne: squad._id }, 'members.user': applicantId }).select('name');
    assert(!alreadyElsewhere, `This student already joined "${alreadyElsewhere?.name}" — each student can only be in 1 squad`, 409);
    assert(squad.members.length < Math.min(10, squad.maxMembers || 10), 'Squad is full (10/10)', 409);
    if (!squad.members.some((m) => sameId(m.user, applicantId))) {
      squad.members.push({ user: applicantId, role: 'member', joinedAt: new Date() });
    }
  }

  app.status = approve ? 'approved' : 'rejected';
  app.reviewedBy = req.user._id;
  app.reviewedAt = new Date();
  await squad.save();

  if (approve) {
    await Squad.updateMany(
      { _id: { $ne: squad._id }, 'applications.user': applicantId },
      { $pull: { applications: { user: applicantId, status: 'pending' } } },
    );
  }

  await notify([applicantId], {
    type: 'system',
    title: approve ? `🌸 Welcome to ${squad.name}!` : `Application update for ${squad.name}`,
    body: approve ? 'You were approved! Join cleanups with your squadmates to level up together.' : 'The squad could not add new members right now — check out other open squads!',
  });
  await squad.populate(POP);
  send(res, shape(squad, req.user._id));
}

export async function leaveSquad(req, res) {
  const uid = req.user._id;
  const squad = await Squad.findById(req.params.id);
  if (!squad) throw new AppError('Squad not found', 404);
  assert(squad.members.some((m) => sameId(m.user, uid)), 'You are not in this squad', 400);

  if (squad.members.length === 1) {
    await Squad.deleteOne({ _id: squad._id });
    return send(res, { dissolved: true });
  }

  squad.members = squad.members.filter((m) => !sameId(m.user, uid));
  // If the leader left, auto-promote the next longest-standing member so switching is always frictionless
  if (sameId(squad.leader, uid)) {
    squad.leader = squad.members[0].user;
    squad.members[0].role = 'leader';
    await notify([squad.leader], {
      type: 'system',
      title: `🌻 You are now the leader of ${squad.name}`,
      body: 'The previous leader stepped down — you can now review incoming squad applications.',
    });
  }
  await squad.save();
  await squad.populate(POP);
  send(res, shape(squad, uid));
}
