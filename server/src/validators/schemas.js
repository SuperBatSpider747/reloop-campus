import { z } from 'zod';
import {
  BRANCH_CODES, ZONE_IDS, PRIORITIES, REPORT_STATUS, KUDOS, STORE_CATEGORY_IDS, ITEM_CONDITIONS, ITEM_STATUS,
  CHARITY_CATEGORIES, CHARITY_STATUS, FOOD_TYPES, TX_TYPES, ROLE_VALUES, LEADERBOARD_PERIODS,
} from '../config/constants.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const boolish = z.preprocess((v) => (v === 'true' || v === '1' ? true : v === 'false' || v === '0' ? false : v), z.boolean());
const int = (min, max) => z.coerce.number().int().min(min).max(max);
const num = (min, max) => z.coerce.number().min(min).max(max);
const text = (min, max) => z.string().trim().min(min).max(max);
const paging = (maxLimit = 50) => ({ page: int(1, 10000).default(1), limit: int(1, maxLimit).default(20) });

export const idParam = z.object({ id: objectId });

export const auth = {
  register: z.object({
    name: text(2, 60),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8, 'Password needs 8+ characters').max(72),
    branch: z.enum(BRANCH_CODES),
  }),
  login: z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) }),
};

const keyword = z.string().trim().toLowerCase().min(2).max(40);
export const user = {
  updateMe: z
    .object({ name: text(2, 60), avatar: text(1, 30), activeTitle: z.string().trim().max(40).nullable(), wishlist: z.array(keyword).max(15) })
    .partial()
    .strict(),
  wishlist: z.object({ keywords: z.array(keyword).max(15) }),
};

export const report = {
  create: z.object({
    title: text(4, 80),
    description: z.string().trim().max(500).optional().default(''),
    zone: z.enum(ZONE_IDS),
    landmark: z.string().trim().max(120).optional(),
    priority: z.enum(PRIORITIES),
  }),
  list: z.object({
    ...paging(),
    status: z.enum(Object.values(REPORT_STATUS)).optional(),
    zone: z.enum(ZONE_IDS).optional(),
    priority: z.enum(PRIORITIES).optional(),
    branch: z.enum(BRANCH_CODES).optional(),
    mine: boolish.optional(),
  }),
  feed: z.object({ ...paging(), zone: z.enum(ZONE_IDS).optional(), branch: z.enum(BRANCH_CODES).optional() }),
  join: z.object({ squadName: text(2, 44).optional(), squadId: objectId.optional() }),
  checkin: z.object({ code: text(4, 140) }),
  proof: z.object({ note: z.string().trim().max(300).optional() }),
  verify: z.object({ approve: boolish, note: z.string().trim().max(300).optional() }),
  flag: z.object({ reason: text(4, 200), duplicateOf: objectId.optional() }),
  moderate: z.object({ action: z.enum(['restore', 'remove']), note: z.string().trim().max(200).optional() }),
  react: z.object({ type: z.enum(KUDOS) }),
};

export const store = {
  create: z.object({
    title: text(3, 80),
    description: z.string().trim().max(600).optional().default(''),
    category: z.enum(STORE_CATEGORY_IDS),
    condition: z.enum(ITEM_CONDITIONS).default('good'),
    cpPrice: int(1, 100000),
  }),
  update: z
    .object({ title: text(3, 80), description: z.string().trim().max(600), condition: z.enum(ITEM_CONDITIONS), cpPrice: int(1, 100000) })
    .partial()
    .strict(),
  list: z.object({
    ...paging(),
    q: z.string().trim().max(60).optional(),
    category: z.enum(STORE_CATEGORY_IDS).optional(),
    steal: boolish.optional(),
    minPrice: int(0, 100000).optional(),
    maxPrice: int(0, 100000).optional(),
    sort: z.enum(['new', 'price_asc', 'price_desc']).default('new'),
    status: z.enum(Object.values(ITEM_STATUS)).optional(),
  }),
  claim: z.object({ meetupLocation: z.string().trim().max(120).optional(), meetupTime: z.coerce.date().optional() }),
  confirm: z.object({ code: z.string().regex(/^\d{6}$/, 'Handover code is 6 digits').optional() }),
  feature: z.object({ hours: int(1, 72).optional(), startsAt: z.coerce.date().optional(), volunteerDiscountPct: int(0, 50).optional() }),
};

export const charity = {
  log: z
    .object({
      category: z.enum(CHARITY_CATEGORIES),
      items: z
        .array(z.object({ name: text(2, 60), qty: int(1, 50), foodType: z.enum(FOOD_TYPES).optional(), note: z.string().trim().max(120).optional() }))
        .min(1)
        .max(20),
      kitCount: int(1, 10).default(1),
      dropDesk: z.string().trim().max(80).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .refine((d) => d.category !== 'food' || d.items.every((i) => i.foodType), { message: 'Every food item needs a foodType', path: ['items'] }),
  verify: z.object({ approve: boolish, verifiedKits: int(0, 10).optional(), note: z.string().trim().max(300).optional() }),
  list: z.object({
    ...paging(),
    status: z.enum(Object.values(CHARITY_STATUS)).optional(),
    category: z.enum(CHARITY_CATEGORIES).optional(),
    branch: z.enum(BRANCH_CODES).optional(),
  }),
  batch: z.object({
    ngoName: text(2, 80),
    ngoContact: z.string().trim().max(120).optional(),
    category: z.enum(['clothes', 'food', 'mixed']).default('mixed'),
    dropIds: z.array(objectId).max(500).optional(),
  }),
  handover: z.object({ receiptNote: z.string().trim().max(300).optional() }),
};

export const acp = { convert: z.object({ acp: int(1, 50) }) };

export const points = { list: z.object({ ...paging(100), type: z.enum(TX_TYPES).optional() }) };

export const leaderboard = {
  query: z.object({
    period: z.enum(LEADERBOARD_PERIODS).default('semester'),
    branch: z.enum(BRANCH_CODES).optional(),
    limit: int(3, 100).default(25),
  }),
};

export const branch = { query: z.object({ branch: z.enum(BRANCH_CODES).optional() }) };

const settingsPatch = z
  .object({
    cp: z
      .object({
        globalMultiplier: num(0.5, 5),
        signupBonus: int(0, 500),
        reportReward: int(0, 500),
        cleanupBase: z.object({ low: int(1, 1000), medium: int(1, 1000), urgent: int(1, 2000) }).partial(),
        sosMultiplier: num(1, 5),
        charityPerItem: z.object({ clothes: int(0, 100), food: int(0, 100) }).partial(),
        charityMaxPerDrop: int(10, 1000),
        comboBonusPct: int(0, 100),
        comboMinBonus: int(0, 500),
        streakBonus: int(0, 500),
        doublePointMultiplier: num(1, 5),
      })
      .partial(),
    sos: z.object({ windowMinutes: int(10, 240), maxResponders: int(1, 20) }).partial(),
    squadMaxSize: int(2, 30),
    store: z
      .object({
        stealThresholdPct: int(10, 100),
        stealMinSamples: int(1, 50),
        dropDurationHours: int(1, 72),
        dropEarlyAccessMinutes: int(0, 720),
        volunteerDiscountPct: int(0, 50),
        volunteerActiveDays: int(1, 60),
        maxActiveListings: int(1, 100),
        maxPairTradesPerWeek: int(1, 20),
        minPrice: int(1, 1000),
        maxPrice: int(10, 100000),
      })
      .partial(),
    acp: z
      .object({
        cpPerAcp: int(10, 10000),
        semesterCap: int(1, 200),
        maxPerConversion: int(1, 50),
        cooldownHours: int(0, 720),
        minVerifiedActivities: int(0, 100),
        tiers: z.array(z.object({ name: text(2, 30), acp: int(0, 500) })).min(1).max(10),
      })
      .partial(),
    charity: z
      .object({
        milestoneTarget: int(5, 10000),
        milestoneCurrent: int(0, 10000),
        doublePointHours: int(1, 72),
        maxPendingPerUser: int(1, 20),
        approvedFoodTypes: z.array(z.enum(FOOD_TYPES)).min(1),
      })
      .partial(),
    limits: z.object({ reportsPerHour: int(1, 100) }).partial(),
  })
  .partial()
  .strict();

export const admin = {
  users: z.object({ ...paging(100), q: z.string().trim().max(60).optional(), role: z.enum(ROLE_VALUES).optional(), branch: z.enum(BRANCH_CODES).optional() }),
  role: z.object({ role: z.enum(ROLE_VALUES), branch: z.enum(BRANCH_CODES).nullable().optional() }),
  status: z.object({ isActive: boolish }),
  adjust: z.object({
    userId: objectId,
    amount: z.number().int().min(-5000).max(5000).refine((v) => v !== 0, 'Amount cannot be 0'),
    note: text(5, 280),
  }),
  ledger: z.object({
    ...paging(200),
    user: objectId.optional(),
    type: z.enum(TX_TYPES).optional(),
    branch: z.enum(BRANCH_CODES).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
  doublePoints: z.object({ hours: int(1, 72), reason: text(3, 120).optional() }),
  settings: settingsPatch,
  logins: z.object({
    ...paging(100),
    eventType: z.enum(['login_success', 'login_failed', 'register']).optional(),
    q: z.string().trim().max(80).optional(),
  }),
};

export const squad = {
  create: z.object({
    name: text(3, 44),
    tagline: z.string().trim().max(140).optional(),
    emblem: z.string().trim().max(12).optional(),
    accentColor: z.string().trim().max(20).optional(),
    homeZone: z.enum(ZONE_IDS).nullable().optional(),
    isOpen: boolish.optional(),
    maxMembers: int(2, 10).optional(),
  }),
  apply: z.object({ message: z.string().trim().max(220).optional() }),
  review: z.object({ applicantId: objectId, approve: boolish }),
};

export const forum = {
  list: z.object({
    ...paging(50),
    channel: z.enum(['general', 'squad_rally', 'eco_ideas', 'store_iso', 'shoutouts']).optional(),
    q: z.string().trim().max(60).optional(),
  }),
  create: z.object({
    title: text(3, 100),
    body: text(4, 1000),
    channel: z.enum(['general', 'squad_rally', 'eco_ideas', 'store_iso', 'shoutouts']).default('general'),
    tags: z.array(text(2, 24)).max(5).optional(),
  }),
  reply: z.object({ body: text(1, 400) }),
};

export const support = {
  create: z.object({
    category: z.enum(['complaint', 'cp_dispute', 'feature_request', 'bug', 'other']).default('other'),
    priority: z.enum(['low', 'normal', 'urgent']).default('normal'),
    subject: text(4, 120),
    message: text(10, 1500),
    reference: z.string().trim().max(120).optional(),
  }),
  list: z.object({
    ...paging(100),
    status: z.enum(['open', 'in_review', 'resolved', 'closed']).optional(),
    category: z.enum(['complaint', 'cp_dispute', 'feature_request', 'bug', 'other']).optional(),
  }),
  respond: z.object({
    status: z.enum(['open', 'in_review', 'resolved', 'closed']).optional(),
    adminReply: z.string().trim().max(1500).optional(),
  }),
};
