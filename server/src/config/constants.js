export const ROLES = Object.freeze({ STUDENT: 'student', INCHARGE: 'incharge', ADMIN: 'admin' });
export const ROLE_VALUES = Object.values(ROLES);

export const BRANCHES = [
  { code: 'CSE', name: 'Computer Science', color: '#16A34A', mascot: 'byte-sprout' },
  { code: 'ECE', name: 'Electronics & Comm.', color: '#84CC16', mascot: 'chip-leaf' },
  { code: 'ME', name: 'Mechanical', color: '#F97316', mascot: 'gear-bin' },
  { code: 'CE', name: 'Civil', color: '#0EA5E9', mascot: 'brick-bud' },
  { code: 'EEE', name: 'Electrical', color: '#EAB308', mascot: 'volt-pod' },
  { code: 'BBA', name: 'Business', color: '#A855F7', mascot: 'coin-clover' },
];
export const BRANCH_CODES = BRANCHES.map((b) => b.code);
export const branchInfo = (code) => BRANCHES.find((b) => b.code === code) ?? null;

// Campus perimeter zones; `map` = % coordinates on the stylised turf map (Phase 3).
export const ZONES = [
  { id: 'north-gate', name: 'North Gate Plaza', emoji: '🚪', map: { x: 50, y: 8 } },
  { id: 'hostel-row', name: 'Hostel Row', emoji: '🛏️', map: { x: 86, y: 24 } },
  { id: 'canteen-strip', name: 'Canteen Strip', emoji: '🍜', map: { x: 90, y: 58 } },
  { id: 'sports-complex', name: 'Sports Complex', emoji: '🏸', map: { x: 70, y: 88 } },
  { id: 'south-boundary', name: 'South Boundary Wall', emoji: '🧱', map: { x: 34, y: 92 } },
  { id: 'lake-trail', name: 'Lake Trail', emoji: '🦆', map: { x: 9, y: 66 } },
  { id: 'parking-bay', name: 'Parking Bay', emoji: '🛵', map: { x: 12, y: 28 } },
  { id: 'library-lawn', name: 'Library Lawn', emoji: '📚', map: { x: 50, y: 50 } },
];
export const ZONE_IDS = ZONES.map((z) => z.id);
export const zoneName = (id) => ZONES.find((z) => z.id === id)?.name ?? id;

export const PRIORITIES = ['Low', 'Medium', 'Urgent Hazard'];
export const PRIORITY_KEY = Object.freeze({ Low: 'low', Medium: 'medium', 'Urgent Hazard': 'urgent' });

export const REPORT_STATUS = Object.freeze({
  AWAITING_APPROVAL: 'awaiting_approval',
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  PENDING: 'pending_verification',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
  FLAGGED: 'flagged',
  REMOVED: 'removed',
});
export const ACTIVE_REPORT_STATUSES = [REPORT_STATUS.OPEN, REPORT_STATUS.IN_PROGRESS];
export const KUDOS = ['fire', 'sprout', 'muscle', 'crown'];

export const STORE_CATEGORIES = [
  { id: 'electronics', label: 'Electronics', emoji: '🎧' },
  { id: 'books', label: 'Books & Notes', emoji: '📘' },
  { id: 'dorm_gear', label: 'Dorm Gear', emoji: '🛋️' },
  { id: 'stationery', label: 'Stationery & Lab', emoji: '📐' },
  { id: 'sports', label: 'Sports & Cycles', emoji: '🚲' },
  { id: 'clothing', label: 'Clothing', emoji: '🧥' },
  { id: 'other', label: 'Other', emoji: '📦' },
];
export const STORE_CATEGORY_IDS = STORE_CATEGORIES.map((c) => c.id);
export const ITEM_CONDITIONS = ['like_new', 'good', 'fair', 'for_parts'];
export const ITEM_STATUS = Object.freeze({ AVAILABLE: 'available', RESERVED: 'reserved', SOLD: 'sold', REMOVED: 'removed' });

export const CHARITY_CATEGORIES = ['clothes', 'food'];
export const CHARITY_STATUS = Object.freeze({
  LOGGED: 'logged',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
  BATCHED: 'batched',
  HANDED_OVER: 'handed_over',
});
export const FOOD_TYPES = ['packaged_dry', 'sealed_canned', 'grains_pulses', 'fresh_fruit', 'baby_food', 'home_cooked'];
export const DEFAULT_APPROVED_FOOD = ['packaged_dry', 'sealed_canned', 'grains_pulses', 'fresh_fruit', 'baby_food'];

export const TX = Object.freeze({
  SIGNUP_BONUS: 'SIGNUP_BONUS',
  REPORT_REWARD: 'REPORT_REWARD',
  CLEANUP_REWARD: 'CLEANUP_REWARD',
  CHARITY_REWARD: 'CHARITY_REWARD',
  COMBO_BONUS: 'COMBO_BONUS',
  STREAK_BONUS: 'STREAK_BONUS',
  ESCROW_HOLD: 'ESCROW_HOLD',
  ESCROW_RELEASE: 'ESCROW_RELEASE',
  ESCROW_REFUND: 'ESCROW_REFUND',
  ACP_CONVERSION: 'ACP_CONVERSION',
  ADMIN_ADJUSTMENT: 'ADMIN_ADJUSTMENT',
});
export const TX_TYPES = Object.values(TX);
// Earnings that count toward impact leaderboards and are ACP-eligible.
export const IMPACT_TX_TYPES = [TX.REPORT_REWARD, TX.CLEANUP_REWARD, TX.CHARITY_REWARD, TX.COMBO_BONUS, TX.STREAK_BONUS];
export const COMBO_BASE_TYPES = [TX.REPORT_REWARD, TX.CLEANUP_REWARD, TX.CHARITY_REWARD];

export const BADGES = Object.freeze({
  first_responder: { title: 'First Responder', emoji: '🚨', description: 'Cleared an SOS hazard before the clock hit zero' },
  trash_slayer: { title: 'Trash Slayer', emoji: '🗡️', description: '8+ verified cleanups' },
  zero_waste_plug: { title: 'Zero-Waste Plug', emoji: '🔌', description: '3+ store sales and 3+ charity drops' },
  combo_king: { title: 'Combo Royalty', emoji: '♻️', description: 'Completed a Circular Combo week' },
  charity_champ: { title: 'Kindness Dealer', emoji: '💚', description: '5+ verified charity drops' },
  steal_hunter: { title: 'Steal Hunter', emoji: '🏷️', description: 'Snagged a below-average-price steal' },
  streak_7: { title: 'On a Roll', emoji: '🔥', description: '7-day activity streak' },
});
export const BADGE_KEYS = Object.keys(BADGES);
export const AURA_PRIORITY = ['first_responder', 'trash_slayer', 'zero_waste_plug', 'combo_king', 'charity_champ', 'steal_hunter', 'streak_7'];
export const DEFAULT_TITLE = 'Fresh Recruit';
export const BADGE_RULES = Object.freeze({
  trash_slayer: { cleanups: 8 },
  zero_waste_plug: { sales: 3, charityDrops: 3 },
  charity_champ: { charityDrops: 5 },
  streak_7: { streak: 7 },
});

export const NOTIFICATION_TYPES = ['wishlist', 'sos', 'verification', 'escrow', 'badge', 'milestone', 'combo', 'charity', 'drop', 'system'];
export const LEADERBOARD_PERIODS = ['week', 'month', 'semester', 'all'];
