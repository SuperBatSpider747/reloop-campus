import { User, Squad, ForumPost, SupportTicket } from '../models/index.js';
import { addHours, addMinutes, daysAgo } from '../utils/time.js';

/**
 * Non-destructive startup helper: if an existing MongoDB database predates Squads, Forum,
 * or Support Tickets, populate realistic starter items without touching existing users/reports.
 */
export async function ensureCommunityDefaults() {
  const [squadCount, forumCount, ticketCount] = await Promise.all([
    Squad.countDocuments(),
    ForumPost.countDocuments(),
    SupportTicket.countDocuments(),
  ]);
  if (squadCount > 0 && forumCount > 0 && ticketCount > 0) return;

  const users = await User.find().select('_id email role branch name').lean();
  if (!users.length) return;
  const byEmail = (e) => users.find((u) => u.email === e);
  const students = users.filter((u) => u.role === 'student');
  const admin = byEmail('admin@campus.edu') || users.find((u) => u.role === 'admin') || users[0];
  const incharge = byEmail('incharge@campus.edu') || users.find((u) => u.role === 'incharge') || admin;
  const pick = (email, idx = 0) => byEmail(email) || students[idx % Math.max(1, students.length)] || users[0];

  const now = new Date();
  const s1 = pick('student@campus.edu', 0);
  const s2 = pick('diya@campus.edu', 1);
  const s3 = pick('kabir@campus.edu', 2);
  const s4 = pick('ananya@campus.edu', 3);
  const s5 = pick('dev@campus.edu', 4);
  const s6 = pick('sana@campus.edu', 5);
  const s7 = pick('riya@campus.edu', 6);
  const s8 = pick('tanya@campus.edu', 7);
  const s9 = pick('arjun@campus.edu', 8);

  if (squadCount === 0) {
    const uniqMembers = (list) => {
      const seen = new Set();
      return list.filter((m) => {
        const id = String(m.user);
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    };
    await Squad.insertMany([
      {
        name: 'Petal Patrol',
        tagline: 'Cross-branch morning sweeps around North Gate & Canteen Strip — all majors welcome!',
        emblem: '🌻',
        accentColor: '#16A34A',
        homeZone: 'north-gate',
        isOpen: true,
        maxMembers: 10,
        leader: s2._id,
        members: uniqMembers([
          { user: s2._id, role: 'leader', joinedAt: daysAgo(14) },
          { user: s1._id, role: 'co-lead', joinedAt: daysAgo(13) },
          { user: s9._id, role: 'member', joinedAt: daysAgo(10) },
        ]),
        stats: { cleanups: 9, totalCp: 1380, sosClutches: 3 },
      },
      {
        name: 'Lake Lotus Crew',
        tagline: 'Protecting Lake Trail & Library Lawn with chill weekend walks (mixed branches!).',
        emblem: '🪷',
        accentColor: '#0EA5E9',
        homeZone: 'lake-trail',
        isOpen: false,
        maxMembers: 10,
        leader: s3._id,
        members: uniqMembers([
          { user: s3._id, role: 'leader', joinedAt: daysAgo(12) },
          { user: s7._id, role: 'member', joinedAt: daysAgo(8) },
        ]),
        applications: [],
        stats: { cleanups: 6, totalCp: 940, sosClutches: 2 },
      },
      {
        name: 'Sunbeam Sweeps',
        tagline: 'Fast hostel-row & sports-complex SOS responders. Zero judgment, pure teamwork.',
        emblem: '🌿',
        accentColor: '#F97316',
        homeZone: 'sports-complex',
        isOpen: true,
        maxMembers: 10,
        leader: s5._id,
        members: uniqMembers([
          { user: s5._id, role: 'leader', joinedAt: daysAgo(9) },
          { user: s6._id, role: 'member', joinedAt: daysAgo(9) },
        ]),
        stats: { cleanups: 5, totalCp: 720, sosClutches: 2 },
      },
      {
        name: 'Bloom Builders',
        tagline: 'Open to all branches — recycling sorting, friendly campus sweeps & charity kit packing.',
        emblem: '🌸',
        accentColor: '#A855F7',
        homeZone: 'library-lawn',
        isOpen: true,
        maxMembers: 10,
        leader: s8._id,
        members: uniqMembers([
          { user: s8._id, role: 'leader', joinedAt: daysAgo(7) },
          { user: s4._id, role: 'member', joinedAt: daysAgo(4) },
        ]),
        stats: { cleanups: 3, totalCp: 410, sosClutches: 1 },
      },
    ]);
  }

  if (forumCount === 0) {
    await ForumPost.insertMany([
      {
        author: admin._id,
        channel: 'general',
        title: '🌿 Welcome to the ReLoop Eco Lounge — Say Hi!',
        body: 'Introduce yourself, rally a mixed-branch cleanup squad, share sustainability ideas, or shout out a teammate who made campus brighter today.',
        tags: ['welcome', 'community'],
        pinned: true,
        cheers: [s1._id, s2._id, s3._id, s4._id],
        replies: [
          { author: s2._id, body: 'Hey everyone! Petal Patrol has open spots (up to 10 members, all branches welcome) — come join our morning sweep ☕🌻', createdAt: addHours(now, -5) },
        ],
        createdAt: daysAgo(2),
      },
      {
        author: s1._id,
        channel: 'squad_rally',
        title: 'Need 2 more hands for Lake Trail SOS cleanup 🚨',
        body: 'Grabbed gloves from security — bring your QR Check-In Pass and let’s earn +15% Squad Synergy + 2x SOS bonus together!',
        tags: ['sos', 'lake-trail'],
        cheers: [s3._id, s7._id],
        replies: [{ author: s7._id, body: 'On my way with bags!', createdAt: addMinutes(now, -20) }],
        createdAt: addMinutes(now, -40),
      },
    ]);
  }

  if (ticketCount === 0) {
    await SupportTicket.insertMany([
      {
        sender: s1._id,
        senderRole: s1.role,
        senderBranch: s1.branch,
        category: 'feature_request',
        priority: 'normal',
        subject: 'Add extra recycling bin near Library Lawn East bench',
        message: 'Our squad noticed plastic bottles piling up near the East reading bench every evening. Could the campus committee place a segregated blue/green bin pair there?',
        reference: 'Zone: library-lawn',
        status: 'open',
        createdAt: addHours(now, -6),
      },
      {
        sender: incharge._id,
        senderRole: incharge.role,
        senderBranch: incharge.branch,
        category: 'other',
        priority: 'normal',
        subject: 'Requesting 20 pairs of reusable cleanup gloves for weekend drive',
        message: 'Multiple mixed-branch squads are joining Saturday’s campus drive — requesting fresh gloves and biodegradable sacks at the Student Union desk.',
        reference: 'Weekend Eco Drive',
        status: 'in_review',
        adminReply: 'Approved! 25 pairs of gloves + sacks will be ready at Student Union Eco Desk by Friday 4 PM.',
        repliedBy: admin._id,
        repliedAt: addHours(now, -2),
        createdAt: daysAgo(1),
      },
    ]);
  }
}
