import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { ROLES, REPORT_STATUS, ITEM_STATUS, CHARITY_STATUS, TX } from '../config/constants.js';
import {
  User,
  WasteReport,
  StoreItem,
  CharityDrop,
  CharityBatch,
  PointTransaction,
  Counter,
  Notification,
  Settings,
  LoginEvent,
  Squad,
  ForumPost,
} from '../models/index.js';
import { applyTx, recordTx } from '../services/ledger.service.js';
import { getSettings, invalidateSettingsCache } from '../services/settings.service.js';
import { addHours, addMinutes, daysAgo, dayKey, weekKey, semesterKey } from '../utils/time.js';

const DEMO_PASSWORD = 'Password123!';

const escapeXml = (str = '') =>
  String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

function writePlaceholderSvg(filename, { bg, accent, emoji, title, subtitle }) {
  const dir = path.join(env.uploadDir, 'seed');
  fs.mkdirSync(dir, { recursive: true });
  const safeTitle = escapeXml(title);
  const safeSub = escapeXml(subtitle);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
  <rect width="800" height="520" rx="28" fill="${bg}"/>
  <circle cx="690" cy="90" r="120" fill="${accent}" fill-opacity="0.14"/>
  <circle cx="110" cy="440" r="140" fill="${accent}" fill-opacity="0.10"/>
  <rect x="44" y="44" width="712" height="432" rx="22" fill="#FFFFFF" fill-opacity="0.72" stroke="${accent}" stroke-opacity="0.25" stroke-width="2"/>
  <text x="400" y="215" font-size="96" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${emoji}</text>
  <text x="400" y="305" font-size="30" font-weight="700" fill="#111827" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${safeTitle}</text>
  <text x="400" y="348" font-size="18" font-weight="500" fill="#6B7280" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${safeSub}</text>
  <rect x="305" y="388" width="190" height="34" rx="17" fill="${accent}" fill-opacity="0.16"/>
  <text x="400" y="410" font-size="13" font-weight="700" fill="${accent}" text-anchor="middle" font-family="system-ui, sans-serif">ReLoop Campus</text>
</svg>`;
  fs.writeFileSync(path.join(dir, filename), svg, 'utf8');
  return `/uploads/seed/${filename}`;
}

export function generateSeedAssets() {
  return {
    wasteBefore1: writePlaceholderSvg('waste-before-1.svg', { bg: '#FEF2F2', accent: '#EF4444', emoji: '🗑️', title: 'Overflowing Canteen Bins', subtitle: 'Before · Canteen Strip' }),
    wasteAfter1: writePlaceholderSvg('waste-after-1.svg', { bg: '#DCFCE7', accent: '#16A34A', emoji: '✨', title: 'Spotless Canteen Strip', subtitle: 'After Glow-Up · 4 bags sorted' }),
    wasteBefore2: writePlaceholderSvg('waste-before-2.svg', { bg: '#FFF7ED', accent: '#F97316', emoji: '🥤', title: 'Plastic Cup Pileup', subtitle: 'Before · North Gate Plaza' }),
    wasteAfter2: writePlaceholderSvg('waste-after-2.svg', { bg: '#ECFCCB', accent: '#65A30D', emoji: '🌱', title: 'North Gate Sparkles', subtitle: 'After Glow-Up · Recycled' }),
    wasteBefore3: writePlaceholderSvg('waste-before-3.svg', { bg: '#FEF2F2', accent: '#DC2626', emoji: '⚠️', title: 'Broken Glass by Lake Trail', subtitle: 'URGENT HAZARD · SOS Bounty' }),
    wasteBefore4: writePlaceholderSvg('waste-before-4.svg', { bg: '#FFF7ED', accent: '#EA580C', emoji: '📦', title: 'Soggy Cardboard Dump', subtitle: 'Before · Hostel Row' }),
    wasteAfter4: writePlaceholderSvg('waste-after-4.svg', { bg: '#DCFCE7', accent: '#16A34A', emoji: '🌿', title: 'Hostel Row Cleared', subtitle: 'After Glow-Up · Paper Recyclers' }),
    wasteBefore5: writePlaceholderSvg('waste-before-5.svg', { bg: '#FEF2F2', accent: '#EF4444', emoji: '🚨', title: 'E-Waste & Paint Cans', subtitle: 'URGENT HAZARD · South Boundary' }),
    itemKeyboard: writePlaceholderSvg('item-keyboard.svg', { bg: '#ECFCCB', accent: '#16A34A', emoji: '⌨️', title: 'Keychron K2 Mechanical', subtitle: 'Drop of the Day · Like New' }),
    itemHeadphones: writePlaceholderSvg('item-headphones.svg', { bg: '#EFF6FF', accent: '#2563EB', emoji: '🎧', title: 'Sony Noise-Cancelling', subtitle: 'Electronics · Good Condition' }),
    itemArduino: writePlaceholderSvg('item-arduino.svg', { bg: '#F0FDF4', accent: '#16A34A', emoji: '🤖', title: 'Arduino Uno Starter Kit', subtitle: 'Electronics · Certified Steal' }),
    itemBookDsa: writePlaceholderSvg('item-book-dsa.svg', { bg: '#FEF9C3', accent: '#CA8A04', emoji: '📘', title: 'CLRS Algorithms 4th Ed', subtitle: 'Books & Notes · Like New' }),
    itemBookCalc: writePlaceholderSvg('item-book-calc.svg', { bg: '#FEF3C7', accent: '#D97706', emoji: '📗', title: 'Calculus & Linear Algebra Set', subtitle: 'Books & Notes · Certified Steal' }),
    itemLamp: writePlaceholderSvg('item-lamp.svg', { bg: '#FFF7ED', accent: '#F97316', emoji: '💡', title: 'Warm LED Desk Lamp', subtitle: 'Dorm Gear · Certified Steal' }),
    itemKettle: writePlaceholderSvg('item-kettle.svg', { bg: '#F3E8FF', accent: '#9333EA', emoji: '🫖', title: '1.5L Electric Kettle', subtitle: 'Dorm Gear · Good Condition' }),
    itemCycle: writePlaceholderSvg('item-cycle.svg', { bg: '#ECFEFF', accent: '#0891B2', emoji: '🚲', title: 'Single-Speed Campus Cycle', subtitle: 'Sports & Cycles · Fair' }),
    itemHoodie: writePlaceholderSvg('item-hoodie.svg', { bg: '#FDF2F8', accent: '#DB2777', emoji: '🧥', title: 'Oversized Campus Hoodie (L)', subtitle: 'Clothing · Like New' }),
    itemLabcoat: writePlaceholderSvg('item-labcoat.svg', { bg: '#F1F5F9', accent: '#475569', emoji: '🥼', title: 'Chemistry Lab Coat + Goggles', subtitle: 'Stationery & Lab · Good' }),
    itemCalc: writePlaceholderSvg('item-calc.svg', { bg: '#ECFDF5', accent: '#059669', emoji: '🧮', title: 'Casio fx-991EX ClassWiz', subtitle: 'Stationery & Lab · Like New' }),
  };
}

export async function seedDatabase({ silent = false } = {}) {
  const log = (...args) => { if (!silent) console.log(...args); };
  const assets = generateSeedAssets();

  // Clear existing data (bypass immutable ledger middleware via raw collection)
  await Promise.all([
    User.deleteMany({}),
    WasteReport.deleteMany({}),
    StoreItem.deleteMany({}),
    CharityDrop.deleteMany({}),
    CharityBatch.deleteMany({}),
    PointTransaction.collection.deleteMany({}),
    Counter.deleteMany({}),
    Notification.deleteMany({}),
    Settings.deleteMany({}),
    LoginEvent.deleteMany({}),
    Squad.deleteMany({}),
    ForumPost.deleteMany({}),
  ]);
  invalidateSettingsCache();
  await getSettings();

  const now = new Date();
  const today = dayKey(now);
  const wk = weekKey(now);
  const sem = semesterKey(now);

  // 1. Users (3 required demo logins + rich cast across all 6 branches)
  const userDefs = [
    { key: 'student', name: 'Aarav Sharma', email: 'student@campus.edu', role: ROLES.STUDENT, branch: 'CSE', avatar: 'sprout', wishlist: ['arduino', 'headphones', 'lamp', 'textbook'], streak: { current: 5, longest: 8, lastActiveDay: today }, badges: [{ key: 'first_responder', earnedAt: daysAgo(4) }, { key: 'steal_hunter', earnedAt: daysAgo(2) }, { key: 'streak_7', earnedAt: daysAgo(6) }], activeTitle: 'First Responder' },
    { key: 'incharge', name: 'Meera Nair', email: 'incharge@campus.edu', role: ROLES.INCHARGE, branch: 'CSE', avatar: 'leaf' },
    { key: 'admin', name: 'Rohan Verma', email: 'admin@campus.edu', role: ROLES.ADMIN, branch: null, avatar: 'crown' },
    { key: 'inchargeEce', name: 'Vikram Menon', email: 'ece.incharge@campus.edu', role: ROLES.INCHARGE, branch: 'ECE', avatar: 'bolt' },

    { key: 'diya', name: 'Diya Patel', email: 'diya@campus.edu', role: ROLES.STUDENT, branch: 'CSE', avatar: 'flower', wishlist: ['keyboard', 'kettle'], streak: { current: 9, longest: 9, lastActiveDay: today }, badges: [{ key: 'trash_slayer', earnedAt: daysAgo(3) }, { key: 'first_responder', earnedAt: daysAgo(5) }, { key: 'combo_king', earnedAt: daysAgo(1) }, { key: 'streak_7', earnedAt: daysAgo(2) }], activeTitle: 'Trash Slayer' },
    { key: 'kabir', name: 'Kabir Mehta', email: 'kabir@campus.edu', role: ROLES.STUDENT, branch: 'ECE', avatar: 'chip', wishlist: ['arduino', 'calculator'], streak: { current: 4, longest: 6, lastActiveDay: today }, badges: [{ key: 'first_responder', earnedAt: daysAgo(2) }, { key: 'zero_waste_plug', earnedAt: daysAgo(3) }], activeTitle: 'Zero-Waste Plug' },
    { key: 'ananya', name: 'Ananya Iyer', email: 'ananya@campus.edu', role: ROLES.STUDENT, branch: 'ECE', avatar: 'spark', wishlist: ['book', 'hoodie'], streak: { current: 3, longest: 5, lastActiveDay: today }, badges: [{ key: 'charity_champ', earnedAt: daysAgo(4) }], activeTitle: 'Kindness Dealer' },
    { key: 'dev', name: 'Dev Kulkarni', email: 'dev@campus.edu', role: ROLES.STUDENT, branch: 'ME', avatar: 'gear', wishlist: ['cycle', 'lamp'], streak: { current: 6, longest: 6, lastActiveDay: today }, badges: [{ key: 'first_responder', earnedAt: daysAgo(1) }] },
    { key: 'sana', name: 'Sana Khan', email: 'sana@campus.edu', role: ROLES.STUDENT, branch: 'ME', avatar: 'recycle', wishlist: ['lab coat', 'kettle'], streak: { current: 2, longest: 4, lastActiveDay: today }, badges: [] },
    { key: 'ishaan', name: 'Ishaan Gupta', email: 'ishaan@campus.edu', role: ROLES.STUDENT, branch: 'CE', avatar: 'brick', wishlist: ['cycle', 'calculator'], streak: { current: 3, longest: 3, lastActiveDay: today }, badges: [] },
    { key: 'riya', name: 'Riya Deshmukh', email: 'riya@campus.edu', role: ROLES.STUDENT, branch: 'EEE', avatar: 'bolt', wishlist: ['arduino', 'headphones'], streak: { current: 7, longest: 7, lastActiveDay: today }, badges: [{ key: 'streak_7', earnedAt: daysAgo(1) }, { key: 'first_responder', earnedAt: daysAgo(3) }] },
    { key: 'tanya', name: 'Tanya Kapoor', email: 'tanya@campus.edu', role: ROLES.STUDENT, branch: 'BBA', avatar: 'clover', wishlist: ['hoodie', 'lamp'], streak: { current: 4, longest: 5, lastActiveDay: today }, badges: [{ key: 'combo_king', earnedAt: daysAgo(2) }] },
    { key: 'arjun', name: 'Arjun Reddy', email: 'arjun@campus.edu', role: ROLES.STUDENT, branch: 'CSE', avatar: 'bin', wishlist: ['keyboard'], streak: { current: 2, longest: 2, lastActiveDay: today }, badges: [] },
  ];

  const users = {};
  for (const def of userDefs) {
    const { key, ...data } = def;
    const u = await User.create({ ...data, password: DEMO_PASSWORD });
    users[key] = u;
    if (u.role === ROLES.STUDENT) {
      await applyTx({ userId: u._id, amount: 50, type: TX.SIGNUP_BONUS, note: 'Welcome to the loop 🌱', createdAt: daysAgo(25) });
    }
  }

  // Helper to seed a verified cleanup report + exact ledger transactions
  async function seedVerifiedReport({ title, zone, priority, reporter, squad, squadName, branch, isSos, beforePhoto, afterPhoto, daysBack, baseCp, reactions = [] }) {
    const verifiedAt = daysAgo(daysBack);
    const mult = isSos ? 2 : 1;
    const perMember = baseCp * mult;
    const report = await WasteReport.create({
      reporter: reporter._id,
      branch: reporter.branch,
      title,
      description: `Campus perimeter spot at ${zone} cleared and segregated properly.`,
      landmark: `Near ${zone.replace('-', ' ')}`,
      photo: beforePhoto,
      zone,
      priority,
      status: REPORT_STATUS.VERIFIED,
      isSos,
      sosStartedAt: isSos ? addMinutes(verifiedAt, -50) : null,
      expiresAt: isSos ? addMinutes(verifiedAt, 10) : null,
      maxSquadSize: isSos ? 5 : 8,
      squad: squad.map((u, idx) => ({ user: u._id, joinedAt: addMinutes(verifiedAt, -45 + idx * 2), isLeader: idx === 0, cpAwarded: perMember })),
      squadName,
      proofPhoto: afterPhoto,
      proofNote: 'All dry/wet waste sorted into campus eco-bins!',
      proofSubmittedAt: addMinutes(verifiedAt, -15),
      proofSubmittedBy: squad[0]._id,
      completedBeforeExpiry: isSos,
      verifiedBy: users.incharge._id,
      verifiedAt,
      verificationNote: 'Clean sweep, great work team!',
      resolvedByBranch: branch,
      cpAwardedTotal: perMember * squad.length,
      reactions: reactions.map(([u, type]) => ({ user: u._id, type, at: addMinutes(verifiedAt, 30) })),
      createdAt: addMinutes(verifiedAt, -60),
    });

    for (const member of squad) {
      await applyTx({
        userId: member._id,
        amount: perMember,
        type: TX.CLEANUP_REWARD,
        refId: report._id,
        refModel: 'WasteReport',
        note: `${isSos ? 'SOS clutch' : 'Cleanup'}: ${title}`,
        createdBy: users.incharge._id,
        acpEligible: true,
        meta: { base: baseCp, multipliers: isSos ? [{ label: 'Nick-of-Time SOS', factor: 2 }] : [] },
        createdAt: verifiedAt,
      });
      await User.updateOne({ _id: member._id }, { $inc: { 'stats.cleanups': 1, ...(isSos ? { 'stats.sosResponses': 1 } : {}) } });
    }
    await applyTx({
      userId: reporter._id,
      amount: 10,
      type: TX.REPORT_REWARD,
      refId: report._id,
      refModel: 'WasteReport',
      note: `Spotted & reported: ${title}`,
      createdBy: users.incharge._id,
      acpEligible: true,
      createdAt: verifiedAt,
    });
    await User.updateOne({ _id: reporter._id }, { $inc: { 'stats.reports': 1 } });
    return report;
  }

  // 2. Verified Glow-Ups (populates Glow-Up Feed, Squad Leaderboard, & Branch Turf Wars)
  await seedVerifiedReport({
    title: 'Overflowing Canteen Bins',
    zone: 'canteen-strip',
    priority: 'Urgent Hazard',
    reporter: users.arjun,
    squad: [users.student, users.diya, users.arjun],
    squadName: 'Byte Busters',
    branch: 'CSE',
    isSos: true,
    beforePhoto: assets.wasteBefore1,
    afterPhoto: assets.wasteAfter1,
    daysBack: 2,
    baseCp: 80,
    reactions: [[users.kabir, 'fire'], [users.ananya, 'sprout'], [users.dev, 'muscle'], [users.tanya, 'crown'], [users.diya, 'fire']],
  });
  await seedVerifiedReport({
    title: 'Post-Fest Plastic Cup Pileup',
    zone: 'north-gate',
    priority: 'Medium',
    reporter: users.diya,
    squad: [users.diya, users.student],
    squadName: 'Byte Busters',
    branch: 'CSE',
    isSos: false,
    beforePhoto: assets.wasteBefore2,
    afterPhoto: assets.wasteAfter2,
    daysBack: 4,
    baseCp: 40,
    reactions: [[users.kabir, 'sprout'], [users.riya, 'fire']],
  });
  await seedVerifiedReport({
    title: 'Hostel Block B Cardboard Dump',
    zone: 'hostel-row',
    priority: 'Urgent Hazard',
    reporter: users.ananya,
    squad: [users.kabir, users.ananya],
    squadName: 'Volt Vipers',
    branch: 'ECE',
    isSos: true,
    beforePhoto: assets.wasteBefore4,
    afterPhoto: assets.wasteAfter4,
    daysBack: 3,
    baseCp: 80,
    reactions: [[users.student, 'fire'], [users.diya, 'muscle'], [users.dev, 'sprout']],
  });
  await seedVerifiedReport({
    title: 'Library Lawn Wrapper Trail',
    zone: 'library-lawn',
    priority: 'Low',
    reporter: users.kabir,
    squad: [users.kabir, users.ananya],
    squadName: 'Volt Vipers',
    branch: 'ECE',
    isSos: false,
    beforePhoto: assets.wasteBefore2,
    afterPhoto: assets.wasteAfter2,
    daysBack: 6,
    baseCp: 20,
    reactions: [[users.student, 'sprout']],
  });
  await seedVerifiedReport({
    title: 'Sports Complex Bottle Sweep',
    zone: 'sports-complex',
    priority: 'Urgent Hazard',
    reporter: users.sana,
    squad: [users.dev, users.sana],
    squadName: 'Torque Force',
    branch: 'ME',
    isSos: true,
    beforePhoto: assets.wasteBefore1,
    afterPhoto: assets.wasteAfter1,
    daysBack: 1,
    baseCp: 80,
    reactions: [[users.student, 'crown'], [users.kabir, 'fire']],
  });
  await seedVerifiedReport({
    title: 'Parking Bay Packaging Mess',
    zone: 'parking-bay',
    priority: 'Medium',
    reporter: users.ishaan,
    squad: [users.ishaan, users.dev],
    squadName: 'Concrete Crew',
    branch: 'CE',
    isSos: false,
    beforePhoto: assets.wasteBefore4,
    afterPhoto: assets.wasteAfter4,
    daysBack: 5,
    baseCp: 40,
    reactions: [[users.tanya, 'muscle']],
  });
  await seedVerifiedReport({
    title: 'Lake Trail Snack Litter',
    zone: 'lake-trail',
    priority: 'Urgent Hazard',
    reporter: users.riya,
    squad: [users.riya, users.tanya],
    squadName: 'Watt Watchers',
    branch: 'EEE',
    isSos: true,
    beforePhoto: assets.wasteBefore2,
    afterPhoto: assets.wasteAfter2,
    daysBack: 3,
    baseCp: 80,
    reactions: [[users.student, 'fire'], [users.ananya, 'sprout']],
  });
  await seedVerifiedReport({
    title: 'South Wall Flyer & Cup Mess',
    zone: 'south-boundary',
    priority: 'Medium',
    reporter: users.tanya,
    squad: [users.tanya, users.diya],
    squadName: 'Green Pitch',
    branch: 'BBA',
    isSos: false,
    beforePhoto: assets.wasteBefore4,
    afterPhoto: assets.wasteAfter4,
    daysBack: 2,
    baseCp: 40,
    reactions: [[users.diya, 'sprout']],
  });

  // Extra CSE cleanup at North Gate to give CSE clear turf lead on 2 zones
  await seedVerifiedReport({
    title: 'North Gate Bus-Stop Sweep',
    zone: 'north-gate',
    priority: 'Low',
    reporter: users.student,
    squad: [users.diya, users.arjun],
    squadName: 'Byte Busters',
    branch: 'CSE',
    isSos: false,
    beforePhoto: assets.wasteBefore2,
    afterPhoto: assets.wasteAfter2,
    daysBack: 1,
    baseCp: 20,
    reactions: [[users.student, 'fire']],
  });

  // 3. Active & Pending Waste Reports (Live SOS Bounties + Verification Queue + Flagged)
  const liveSos1 = await WasteReport.create({
    reporter: users.kabir._id,
    branch: 'ECE',
    title: 'Shattered Glass Bottles near Lake Trail Bench',
    description: 'Broken glass scattered across the jogging path — needs gloves & broom ASAP.',
    landmark: 'East wooden bench, Lake Trail',
    photo: assets.wasteBefore3,
    zone: 'lake-trail',
    priority: 'Urgent Hazard',
    status: REPORT_STATUS.IN_PROGRESS,
    isSos: true,
    sosStartedAt: addMinutes(now, -14),
    sosTriggeredBy: users.kabir._id,
    expiresAt: addMinutes(now, 46),
    maxSquadSize: 5,
    squad: [
      { user: users.kabir._id, joinedAt: addMinutes(now, -12), isLeader: true, checkInCode: 'RLP-K8M4Q2', checkedInAt: addMinutes(now, -5), checkedInBy: users.inchargeEce._id },
      { user: users.riya._id, joinedAt: addMinutes(now, -8), isLeader: false, checkInCode: 'RLP-R9N2X7' },
    ],
    squadName: 'Lake Patrol',
  });

  const liveSos2 = await WasteReport.create({
    reporter: users.incharge._id,
    branch: 'CSE',
    title: 'Leaking Paint Cans & E-Waste at South Boundary',
    description: 'Old lab supplies dumped near the back gate. Hazmat gloves at the security booth.',
    landmark: 'Behind Workshop Annex',
    photo: assets.wasteBefore5,
    zone: 'south-boundary',
    priority: 'Urgent Hazard',
    status: REPORT_STATUS.OPEN,
    isSos: true,
    sosStartedAt: addMinutes(now, -5),
    sosTriggeredBy: users.incharge._id,
    expiresAt: addMinutes(now, 55),
    maxSquadSize: 5,
    squad: [],
  });

  // Pending verification in CSE (so incharge@campus.edu has a live review item immediately!)
  await WasteReport.create({
    reporter: users.arjun._id,
    branch: 'CSE',
    title: 'Midnight Maggi Cups behind Hostel Row',
    description: 'About 30 paper cups & foil wrappers blown into the hedges.',
    landmark: 'Hostel Block A back stairs',
    photo: assets.wasteBefore1,
    zone: 'hostel-row',
    priority: 'Medium',
    status: REPORT_STATUS.PENDING,
    maxSquadSize: 8,
    squad: [
      { user: users.arjun._id, joinedAt: addMinutes(now, -75), isLeader: true, checkInCode: 'RLP-A3V9C5', checkedInAt: addMinutes(now, -45), checkedInBy: users.incharge._id },
      { user: users.diya._id, joinedAt: addMinutes(now, -70), isLeader: false, checkInCode: 'RLP-D7P6W4', checkedInAt: addMinutes(now, -44), checkedInBy: users.incharge._id },
    ],
    squadName: 'Byte Busters',
    proofPhoto: assets.wasteAfter1,
    proofNote: 'Hedges cleared and bagged into dry waste!',
    proofSubmittedAt: addMinutes(now, -20),
    proofSubmittedBy: users.arjun._id,
    resolvedByBranch: 'CSE',
  });

  // Open regular report
  const openReport = await WasteReport.create({
    reporter: users.sana._id,
    branch: 'ME',
    title: 'Flyers & Pizza Boxes at Parking Bay',
    description: 'Leftover club promo flyers scattered near scooter racks.',
    landmark: 'Scooter Rack #4',
    photo: assets.wasteBefore4,
    zone: 'parking-bay',
    priority: 'Low',
    status: REPORT_STATUS.OPEN,
    maxSquadSize: 8,
    squad: [],
  });

  // Flagged report (Admin moderation queue)
  await WasteReport.create({
    reporter: users.arjun._id,
    branch: 'CSE',
    title: 'Duplicate Canteen Bin Photo',
    description: 'Looks like the same bin from yesterday.',
    photo: assets.wasteBefore1,
    zone: 'canteen-strip',
    priority: 'Low',
    status: REPORT_STATUS.FLAGGED,
    flag: { flaggedBy: users.incharge._id, reason: 'Duplicate of already-resolved Canteen Strip report', at: addMinutes(now, -90) },
  });

  // 4. Recycle Store (Drop of the Day, Steals, Escrow Held, Sold, Regular Listings)
  const storeItems = await StoreItem.create([
    {
      seller: users.diya._id,
      sellerBranch: 'CSE',
      title: 'Keychron K2 Wireless Mechanical Keyboard',
      description: 'Brown switches, RGB backlight, USB-C cable included. Barely used this semester.',
      category: 'electronics',
      condition: 'like_new',
      photos: [assets.itemKeyboard],
      cpPrice: 180,
      isSteal: true,
      categoryAvgAtListing: 260,
      isDropOfDay: true,
      drop: {
        startsAt: addMinutes(now, -15),
        endsAt: addHours(now, 23.75),
        earlyAccessEndsAt: addMinutes(now, 45),
        volunteerDiscountPct: 15,
        featuredBy: users.admin._id,
      },
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.kabir._id,
      sellerBranch: 'ECE',
      title: 'Sony WH-CH720N Noise-Cancelling Headphones',
      description: 'Great battery life for late-night library grinds. Minor scuff on earcup.',
      category: 'electronics',
      condition: 'good',
      photos: [assets.itemHeadphones],
      cpPrice: 280,
      isSteal: false,
      categoryAvgAtListing: 260,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.riya._id,
      sellerBranch: 'EEE',
      title: 'Arduino Uno R3 + Breadboard & Jumper Kit',
      description: 'Complete IoT lab kit with ultrasonic sensor, LEDs, resistors, and servo.',
      category: 'electronics',
      condition: 'like_new',
      photos: [assets.itemArduino],
      cpPrice: 95,
      isSteal: true,
      categoryAvgAtListing: 260,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.ananya._id,
      sellerBranch: 'ECE',
      title: 'CLRS Introduction to Algorithms (4th Ed)',
      description: 'Clean pages, sticky tabs on DP & Graph chapters. Lifesaver for placements.',
      category: 'books',
      condition: 'like_new',
      photos: [assets.itemBookDsa],
      cpPrice: 110,
      isSteal: false,
      categoryAvgAtListing: 95,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.ishaan._id,
      sellerBranch: 'CE',
      title: 'Calculus + Linear Algebra Textbook Bundle',
      description: 'Stewart Calculus + Gilbert Strang notes. Highlighted key formulas.',
      category: 'books',
      condition: 'good',
      photos: [assets.itemBookCalc],
      cpPrice: 55,
      isSteal: true,
      categoryAvgAtListing: 95,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.tanya._id,
      sellerBranch: 'BBA',
      title: 'Warm Dimmable LED Desk Lamp (USB-C)',
      description: '3 color modes, flexible gooseneck, zero flicker for hostel desks.',
      category: 'dorm_gear',
      condition: 'like_new',
      photos: [assets.itemLamp],
      cpPrice: 60,
      isSteal: true,
      categoryAvgAtListing: 105,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.sana._id,
      sellerBranch: 'ME',
      title: '1.5L Stainless Steel Electric Kettle',
      description: 'Boils Maggi water in 90 seconds flat. Auto shut-off works perfectly.',
      category: 'dorm_gear',
      condition: 'good',
      photos: [assets.itemKettle],
      cpPrice: 120,
      isSteal: false,
      categoryAvgAtListing: 105,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.dev._id,
      sellerBranch: 'ME',
      title: 'Single-Speed Campus Commuter Cycle',
      description: 'Fresh brake pads & oiled chain. Ideal for hostel-to-lecture sprints.',
      category: 'sports',
      condition: 'fair',
      photos: [assets.itemCycle],
      cpPrice: 320,
      isSteal: false,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.diya._id,
      sellerBranch: 'CSE',
      title: 'Oversized Campus TechFest Hoodie (Size L)',
      description: 'Super soft fleece, washed twice, zero pilling.',
      category: 'clothing',
      condition: 'like_new',
      photos: [assets.itemHoodie],
      cpPrice: 85,
      isSteal: false,
      status: ITEM_STATUS.AVAILABLE,
    },
    {
      seller: users.student._id,
      sellerBranch: 'CSE',
      title: 'Chemistry Lab Coat (M) + Safety Goggles',
      description: 'Freshly laundered, done with 1st-year labs so passing it on!',
      category: 'stationery',
      condition: 'good',
      photos: [assets.itemLabcoat],
      cpPrice: 45,
      isSteal: true,
      categoryAvgAtListing: 80,
      status: ITEM_STATUS.AVAILABLE,
    },
  ]);

  // Reserved (in-escrow) item: Aarav (student) claimed Kabir's calculator
  const reservedItem = await StoreItem.create({
    seller: users.kabir._id,
    sellerBranch: 'ECE',
    title: 'Casio fx-991EX ClassWiz Scientific Calculator',
    description: 'Exam-approved, solar + battery, snap-on hard case.',
    category: 'stationery',
    condition: 'like_new',
    photos: [assets.itemCalc],
    cpPrice: 90,
    isSteal: false,
    categoryAvgAtListing: 80,
    status: ITEM_STATUS.RESERVED,
    buyer: users.student._id,
    claimedAt: addHours(now, -3),
    handoverCode: '482915',
    meetup: { location: 'Library Steps', time: addHours(now, 4) },
    escrow: { amount: 90, heldAt: addHours(now, -3) },
  });
  const { tx: holdTx } = await applyTx({
    userId: users.student._id,
    amount: -90,
    type: TX.ESCROW_HOLD,
    refId: reservedItem._id,
    refModel: 'StoreItem',
    note: `Escrow hold: ${reservedItem.title}`,
    createdAt: addHours(now, -3),
  });
  await StoreItem.updateOne({ _id: reservedItem._id }, { $set: { 'escrow.holdTx': holdTx._id } });

  // Sold item (complete escrow cycle)
  const soldItem = await StoreItem.create({
    seller: users.kabir._id,
    sellerBranch: 'ECE',
    title: 'USB-C 6-in-1 Laptop Hub',
    description: 'HDMI + 3x USB 3.0 + SD reader.',
    category: 'electronics',
    condition: 'good',
    photos: [assets.itemArduino],
    cpPrice: 70,
    isSteal: true,
    categoryAvgAtListing: 260,
    status: ITEM_STATUS.SOLD,
    buyer: users.diya._id,
    claimedAt: daysAgo(3),
    soldAt: daysAgo(2),
    escrow: { amount: 70, heldAt: daysAgo(3), releasedAt: daysAgo(2) },
  });
  await applyTx({ userId: users.diya._id, amount: -70, type: TX.ESCROW_HOLD, refId: soldItem._id, refModel: 'StoreItem', note: `Escrow hold: ${soldItem.title}`, createdAt: daysAgo(3) });
  await applyTx({ userId: users.kabir._id, amount: 70, type: TX.ESCROW_RELEASE, refId: soldItem._id, refModel: 'StoreItem', note: `Sale settled: ${soldItem.title}`, createdAt: daysAgo(2) });
  await User.updateOne({ _id: users.kabir._id }, { $inc: { 'stats.sales': 3, 'stats.listings': 4 } });
  await User.updateOne({ _id: users.diya._id }, { $inc: { 'stats.purchases': 1, 'stats.listings': 2 } });
  await User.updateOne({ _id: users.student._id }, { $inc: { 'stats.listings': 1 } });

  // 5. Charity Drive (42 / 50 Kits on the Campus Milestone Meter + NGO batches + Pending Drops)
  async function seedVerifiedDrop({ donor, category, items, kits, daysBack, status = CHARITY_STATUS.VERIFIED }) {
    const verifiedAt = daysAgo(daysBack);
    const perItem = category === 'food' ? 8 : 5;
    const cp = Math.min(100, items.reduce((s, i) => s + i.qty * perItem, 0));
    const drop = await CharityDrop.create({
      donor: donor._id,
      donorBranch: donor.branch,
      category,
      items,
      kitCount: kits,
      verifiedKits: kits,
      dropDesk: 'Student Union Eco Desk',
      status,
      verifiedBy: users.incharge._id,
      verifiedAt,
      verificationNote: 'Clean & sorted, thank you!',
      cpAwarded: cp,
      createdAt: addHours(verifiedAt, -2),
    });
    await applyTx({
      userId: donor._id,
      amount: cp,
      type: TX.CHARITY_REWARD,
      refId: drop._id,
      refModel: 'CharityDrop',
      note: `Charity drop (${category}) verified`,
      createdBy: users.incharge._id,
      acpEligible: true,
      createdAt: verifiedAt,
    });
    await User.updateOne({ _id: donor._id }, { $inc: { 'stats.charityDrops': 1 } });
    return drop;
  }

  const d1 = await seedVerifiedDrop({ donor: users.ananya, category: 'clothes', items: [{ name: 'Winter Jackets', qty: 4 }, { name: 'Cotton Tees', qty: 6 }], kits: 10, daysBack: 8 });
  const d2 = await seedVerifiedDrop({ donor: users.diya, category: 'food', items: [{ name: 'Sealed Rice Packs (1kg)', qty: 5, foodType: 'grains_pulses' }, { name: 'Biscuit Multipacks', qty: 6, foodType: 'packaged_dry' }], kits: 8, daysBack: 7 });
  const d3 = await seedVerifiedDrop({ donor: users.tanya, category: 'clothes', items: [{ name: 'Sweaters & Scarves', qty: 7 }], kits: 7, daysBack: 5 });
  const d4 = await seedVerifiedDrop({ donor: users.student, category: 'food', items: [{ name: 'Oats & Dal Pouches', qty: 6, foodType: 'grains_pulses' }], kits: 6, daysBack: 4 });
  const d5 = await seedVerifiedDrop({ donor: users.kabir, category: 'clothes', items: [{ name: 'Denim Jeans & Shirts', qty: 8 }], kits: 6, daysBack: 2 });
  const d6 = await seedVerifiedDrop({ donor: users.riya, category: 'food', items: [{ name: 'Sealed Peanut Butter Jars', qty: 5, foodType: 'sealed_canned' }], kits: 5, daysBack: 1 });
  // Total verified kits in cycle = 10 + 8 + 7 + 6 + 6 + 5 = 42 / 50 Kits!

  // NGO Batches (1 handed over, 1 ready, d5 & d6 left verified/unbatched for Admin to batch)
  const batch1 = await CharityBatch.create({
    code: 'NGO-SEED-001',
    ngoName: 'Goonj Campus Chapter',
    ngoContact: 'pickup@goonj.org',
    category: 'mixed',
    drops: [d1._id, d2._id],
    totals: { drops: 2, items: 21, kits: 18 },
    status: 'handed_over',
    createdBy: users.admin._id,
    handedOverBy: users.admin._id,
    handedOverAt: daysAgo(6),
    receiptNote: 'Signed receipt #G-4410 collected at South Gate.',
  });
  await CharityDrop.updateMany({ _id: { $in: [d1._id, d2._id] } }, { $set: { status: CHARITY_STATUS.HANDED_OVER, batchId: batch1._id } });

  const batch2 = await CharityBatch.create({
    code: 'NGO-SEED-002',
    ngoName: 'Robin Hood Army',
    ngoContact: '+91-98000-11223',
    category: 'mixed',
    drops: [d3._id, d4._id],
    totals: { drops: 2, items: 13, kits: 13 },
    status: 'ready',
    createdBy: users.admin._id,
  });
  await CharityDrop.updateMany({ _id: { $in: [d3._id, d4._id] } }, { $set: { status: CHARITY_STATUS.BATCHED, batchId: batch2._id } });

  // Pending charity drops awaiting desk verification (1 in CSE so incharge@campus.edu sees it immediately)
  await CharityDrop.create([
    {
      donor: users.student._id,
      donorBranch: 'CSE',
      category: 'clothes',
      items: [{ name: 'Hoodies & Track Pants', qty: 5 }],
      kitCount: 3,
      dropDesk: 'Student Union Eco Desk',
      note: 'Washed and folded in a green tote.',
      status: CHARITY_STATUS.LOGGED,
    },
    {
      donor: users.dev._id,
      donorBranch: 'ME',
      category: 'food',
      items: [{ name: 'Sealed Lentil Packs (1kg)', qty: 4, foodType: 'grains_pulses' }],
      kitCount: 2,
      dropDesk: 'Student Union Eco Desk',
      status: CHARITY_STATUS.LOGGED,
    },
  ]);

  // 6. Seed realistic ACP history + extra verified activity for student@campus.edu so ACP conversion works immediately
  // Ensure Aarav (student) has >= 3 verified activities, >= 200 eligible CP, and 2/3 Circular Combo steps done this week
  await User.updateOne(
    { _id: users.student._id },
    {
      $set: {
        'stats.cleanups': 4,
        'stats.charityDrops': 2,
        'stats.sosResponses': 2,
        combo: { weekKey: wk, cleanup: true, listing: true, charity: false, completedAt: null },
      },
    },
  );
  // Seed a prior ACP conversion for Diya (5 days ago, so no active cooldown)
  const diyaDoc = await User.findById(users.diya._id);
  if (diyaDoc.acpEligibleCp >= 100 && diyaDoc.cpBalance >= 100) {
    const convDate = daysAgo(5);
    const updatedDiya = await User.findByIdAndUpdate(
      users.diya._id,
      { $inc: { cpBalance: -100, acpEligibleCp: -100, acpEarned: 1 }, $set: { acpSemester: { key: sem, earned: 1 }, lastAcpConversionAt: convDate } },
      { new: true },
    );
    await recordTx({
      user: users.diya._id,
      branch: users.diya.branch,
      type: TX.ACP_CONVERSION,
      amount: -100,
      balanceAfter: updatedDiya.cpBalance,
      note: 'Converted 100 CP → 1 ACP',
      meta: { acp: 1, cpPerAcp: 100, semester: sem },
      createdAt: convDate,
    });
  }
  // Seed a past ACP conversion for Aarav too (3 days ago, >24h cooldown) so his ACP history & Sprout progress show up
  const stuDoc = await User.findById(users.student._id);
  if (stuDoc.acpEligibleCp >= 100 && stuDoc.cpBalance >= 100) {
    const convDate = daysAgo(3);
    const updatedStu = await User.findByIdAndUpdate(
      users.student._id,
      { $inc: { cpBalance: -100, acpEligibleCp: -100, acpEarned: 1 }, $set: { acpSemester: { key: sem, earned: 1 }, lastAcpConversionAt: convDate } },
      { new: true },
    );
    await recordTx({
      user: users.student._id,
      branch: users.student.branch,
      type: TX.ACP_CONVERSION,
      amount: -100,
      balanceAfter: updatedStu.cpBalance,
      note: 'Converted 100 CP → 1 ACP',
      meta: { acp: 1, cpPerAcp: 100, semester: sem },
      createdAt: convDate,
    });
  }
  // Give Aarav one more verified cleanup bonus so he starts with ~210+ eligible CP ready to convert!
  await applyTx({
    userId: users.student._id,
    amount: 120,
    type: TX.CLEANUP_REWARD,
    note: 'Weekend Lake Trail Eco-Sprint',
    createdBy: users.incharge._id,
    acpEligible: true,
    createdAt: daysAgo(1),
  });

  // 7. Set Campus Milestone Meter to 42 / 50 Kits
  await Settings.updateOne(
    { key: 'global' },
    {
      $set: {
        'charity.milestoneTarget': 50,
        'charity.milestoneCurrent': 42,
        'charity.milestoneCycle': 1,
      },
    },
    { upsert: true },
  );
  invalidateSettingsCache();

  // 8. Notifications for demo users
  await Notification.insertMany([
    { user: users.student._id, type: 'sos', title: '🚨 SOS bounty live @ Lake Trail', body: 'Shattered glass near East bench — 3 squad slots left for 2x CP!', refId: liveSos1._id, refModel: 'WasteReport' },
    { user: users.student._id, type: 'drop', title: '⏰ Drop of the Day: Keychron K2', body: 'Your active volunteer status unlocked early access + 15% off!', refId: storeItems[0]._id, refModel: 'StoreItem' },
    { user: users.student._id, type: 'wishlist', title: '👀 Wishlist ping: Arduino Uno Kit', body: 'Listed for 95 CP — certified Steal below category average!', refId: storeItems[2]._id, refModel: 'StoreItem' },
    { user: users.incharge._id, type: 'verification', title: '🧹 1 CSE cleanup + 1 charity drop awaiting co-sign', body: 'Open your Branch Dashboard to verify and credit CP.' },
    { user: users.admin._id, type: 'system', title: '🚩 1 flagged report awaiting moderation', body: 'CSE incharge flagged a duplicate Canteen Strip report.' },
  ]);

  // 9. Seed realistic login & security telemetry for Admin Monitoring Panel
  const seededLogins = [
    { u: users.student, eventType: 'login_success', ip: '192.168.1.42', device: 'Mobile', browser: 'Chrome', os: 'Android', reason: 'Authenticated via JWT', at: addMinutes(now, -18), count: 14 },
    { u: users.diya, eventType: 'login_success', ip: '10.24.8.19', device: 'Desktop', browser: 'Chrome', os: 'Windows', reason: 'Authenticated via JWT', at: addMinutes(now, -45), count: 21 },
    { u: users.kabir, eventType: 'login_success', ip: '10.24.12.7', device: 'Mobile', browser: 'Safari', os: 'iOS', reason: 'Authenticated via JWT', at: addHours(now, -2), count: 11 },
    { u: users.incharge, eventType: 'login_success', ip: '10.24.2.5', device: 'Desktop', browser: 'Edge', os: 'Windows', reason: 'Authenticated via JWT', at: addHours(now, -3), count: 17 },
    { u: users.admin, eventType: 'login_success', ip: '127.0.0.1', device: 'Desktop', browser: 'Chrome', os: 'Windows', reason: 'Authenticated via JWT', at: addHours(now, -4), count: 29 },
    { u: users.riya, eventType: 'login_success', ip: '192.168.1.88', device: 'Mobile', browser: 'Safari', os: 'iOS', reason: 'Authenticated via JWT', at: addHours(now, -6), count: 9 },
    { u: users.dev, eventType: 'login_success', ip: '10.24.19.33', device: 'Mobile', browser: 'Chrome', os: 'Android', reason: 'Authenticated via JWT', at: addHours(now, -11), count: 8 },
    { u: users.ananya, eventType: 'login_success', ip: '10.24.14.91', device: 'Desktop', browser: 'Safari', os: 'macOS', reason: 'Authenticated via JWT', at: daysAgo(1), count: 12 },
    { u: users.tanya, eventType: 'login_success', ip: '10.24.6.20', device: 'Mobile', browser: 'Chrome', os: 'Android', reason: 'Authenticated via JWT', at: daysAgo(1), count: 7 },
    { u: users.sana, eventType: 'login_success', ip: '10.24.21.4', device: 'Tablet', browser: 'Safari', os: 'iOS', reason: 'Authenticated via JWT', at: daysAgo(2), count: 5 },
    { u: users.ishaan, eventType: 'login_success', ip: '10.24.9.104', device: 'Desktop', browser: 'Firefox', os: 'Linux', reason: 'Authenticated via JWT', at: daysAgo(3), count: 6 },
    { u: users.arjun, eventType: 'register', ip: '192.168.1.55', device: 'Mobile', browser: 'Chrome', os: 'Android', reason: 'New student account created', at: daysAgo(2), count: 4 },
  ];

  await LoginEvent.insertMany([
    ...seededLogins.map((l) => ({
      user: l.u._id,
      email: l.u.email,
      role: l.u.role,
      branch: l.u.branch,
      eventType: l.eventType,
      reason: l.reason,
      ip: l.ip,
      device: l.device,
      browser: l.browser,
      os: l.os,
      createdAt: l.at,
    })),
    { user: users.student._id, email: users.student.email, role: 'student', branch: 'CSE', eventType: 'login_failed', reason: 'Invalid password', ip: '192.168.1.42', device: 'Mobile', browser: 'Chrome', os: 'Android', createdAt: addHours(now, -5) },
    { user: null, email: 'outsider@gmail.com', role: null, branch: null, eventType: 'login_failed', reason: 'Unknown email', ip: '203.0.113.77', device: 'Desktop', browser: 'Firefox', os: 'Linux', createdAt: addHours(now, -9) },
    { user: users.diya._id, email: users.diya.email, role: 'student', branch: 'CSE', eventType: 'login_success', reason: 'Authenticated via JWT', ip: '10.24.8.19', device: 'Mobile', browser: 'Chrome', os: 'Android', createdAt: daysAgo(4) },
    { user: users.kabir._id, email: users.kabir.email, role: 'student', branch: 'ECE', eventType: 'login_success', reason: 'Authenticated via JWT', ip: '10.24.12.7', device: 'Desktop', browser: 'Chrome', os: 'Windows', createdAt: daysAgo(5) },
  ]);

  await Promise.all(
    seededLogins.map((l) =>
      User.updateOne(
        { _id: l.u._id },
        {
          $set: {
            loginCount: l.count,
            lastLoginAt: l.at,
            lastSeenAt: l.at,
            lastLoginIp: l.ip,
            lastDevice: `${l.device} · ${l.browser} / ${l.os}`,
          },
        },
      ),
    ),
  );

  // 10. Seed Cross-Branch Cleanup Squads (encouraging teamwork & unity!)
  await Squad.insertMany([
    {
      name: 'Petal Patrol',
      tagline: 'Cross-branch morning sweeps around North Gate & Canteen Strip — all majors welcome!',
      emblem: '🌻',
      accentColor: '#16A34A',
      homeZone: 'north-gate',
      isOpen: true,
      maxMembers: 10,
      leader: users.diya._id,
      members: [
        { user: users.diya._id, role: 'leader', joinedAt: daysAgo(14) },
        { user: users.student._id, role: 'co-lead', joinedAt: daysAgo(13) },
        { user: users.arjun._id, role: 'member', joinedAt: daysAgo(10) },
      ],
      stats: { cleanups: 9, totalCp: 1380, sosClutches: 3 },
    },
    {
      name: 'Lake Lotus Crew',
      tagline: 'Protecting Lake Trail & Library Lawn with weekend coffee + cleanup walks.',
      emblem: '🪷',
      accentColor: '#0EA5E9',
      homeZone: 'lake-trail',
      isOpen: false,
      maxMembers: 10,
      leader: users.kabir._id,
      members: [
        { user: users.kabir._id, role: 'leader', joinedAt: daysAgo(12) },
        { user: users.riya._id, role: 'member', joinedAt: daysAgo(8) },
      ],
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
      leader: users.dev._id,
      members: [
        { user: users.dev._id, role: 'leader', joinedAt: daysAgo(9) },
        { user: users.sana._id, role: 'member', joinedAt: daysAgo(9) },
        { user: users.ishaan._id, role: 'member', joinedAt: daysAgo(5) },
      ],
      stats: { cleanups: 5, totalCp: 720, sosClutches: 2 },
    },
    {
      name: 'Bloom Builders',
      tagline: 'Weekend eco-projects, recycling sorting & friendly charity kit packing.',
      emblem: '🌸',
      accentColor: '#A855F7',
      homeZone: 'library-lawn',
      isOpen: true,
      maxMembers: 10,
      leader: users.tanya._id,
      members: [
        { user: users.tanya._id, role: 'leader', joinedAt: daysAgo(7) },
        { user: users.ananya._id, role: 'member', joinedAt: daysAgo(4) },
      ],
      stats: { cleanups: 3, totalCp: 410, sosClutches: 1 },
    },
  ]);

  // 11. Seed Public Eco Lounge Forum Discussions
  await ForumPost.insertMany([
    {
      author: users.admin._id,
      channel: 'general',
      title: '🌿 Welcome to the ReLoop Eco Lounge — Say Hi!',
      body: 'Introduce yourself, rally a cross-branch cleanup squad, share sustainability ideas, or shout out a teammate who made campus brighter today. Remember: every branch wins when campus blooms!',
      tags: ['welcome', 'community'],
      pinned: true,
      cheers: [users.student._id, users.diya._id, users.kabir._id, users.ananya._id, users.tanya._id],
      replies: [
        { author: users.diya._id, body: 'Hey everyone! Petal Patrol is doing a chill 20-min sweep near North Gate tomorrow at 8am — coffee on us afterwards ☕🌻', createdAt: addHours(now, -6) },
        { author: users.kabir._id, body: 'Count me in from ECE! Bringing extra recyclable bags.', createdAt: addHours(now, -4) },
      ],
      createdAt: daysAgo(2),
    },
    {
      author: users.student._id,
      channel: 'squad_rally',
      title: 'Need 2 more hands for Lake Trail SOS glass cleanup 🚨',
      body: 'Grabbed gloves from the security booth — if 2 more folks lock in with our QR Check-In Pass we can clear the East bench safely in 15 mins and earn the +15% Squad Synergy + 2x SOS bonus!',
      tags: ['sos', 'lake-trail', 'squad'],
      cheers: [users.kabir._id, users.riya._id, users.dev._id],
      replies: [
        { author: users.riya._id, body: 'Already locked in! Heading over with a dustpan right now.', createdAt: addMinutes(now, -25) },
      ],
      createdAt: addMinutes(now, -40),
    },
    {
      author: users.ananya._id,
      channel: 'eco_ideas',
      title: 'Idea: Reusable cup discount rack at Canteen Strip? 🪴',
      body: 'Most plastic litter we pick up is disposable chai/coffee cups. What if we pitch a Bring-Your-Own-Tumbler shelf to the canteen committee next week?',
      tags: ['zero-waste', 'canteen', 'idea'],
      cheers: [users.student._id, users.diya._id, users.incharge._id, users.tanya._id],
      replies: [
        { author: users.incharge._id, body: 'Love this! Draft a 3-point proposal here and I will co-sign it for the student council meeting.', createdAt: addHours(now, -9) },
      ],
      createdAt: daysAgo(1),
    },
    {
      author: users.tanya._id,
      channel: 'shoutouts',
      title: 'Huge shoutout to Sunbeam Sweeps & Volt Vipers 🌸',
      body: 'Walking past Sports Complex after yesterday’s tournament and seeing it spotless honestly made my whole week. Thank you guys!',
      tags: ['gratitude', 'shoutout'],
      cheers: [users.dev._id, users.sana._id, users.kabir._id, users.student._id],
      replies: [],
      createdAt: addHours(now, -14),
    },
  ]);

  log('\n🌱 ReLoop Campus database seeded!');
  log('─────────────────────────────────────────────');
  log(`Demo logins (password: ${DEMO_PASSWORD}):`);
  log('  Student:         student@campus.edu  (CSE)');
  log('  Branch Incharge: incharge@campus.edu (CSE)');
  log('  Admin:           admin@campus.edu    (Campus)');
  log(`  Live SOS bounties: 2 | Store items: ${storeItems.length + 2} | Charity meter: 42/50 kits`);
  log('─────────────────────────────────────────────\n');

  return { users, liveSos1, liveSos2, openReport, storeItems, reservedItem };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  connectDB()
    .then(() => seedDatabase())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('💥 Seed failed:', err);
      process.exit(1);
    });
}
