import mongoose from 'mongoose';
import { DEFAULT_APPROVED_FOOD, FOOD_TYPES } from '../config/constants.js';

const { Schema } = mongoose;
const num = (value, extra = {}) => ({ type: Number, default: value, ...extra });

const tierSchema = new Schema({ name: { type: String, required: true }, acp: { type: Number, required: true } }, { _id: false });

const settingsSchema = new Schema(
  {
    key: { type: String, default: 'global', unique: true },
    cp: {
      globalMultiplier: num(1, { min: 0.5, max: 5 }),
      signupBonus: num(50),
      reportReward: num(10),
      cleanupBase: { low: num(20), medium: num(40), urgent: num(80) },
      sosMultiplier: num(2),
      charityPerItem: { clothes: num(5), food: num(8) },
      charityMaxPerDrop: num(100),
      comboBonusPct: num(25),
      comboMinBonus: num(10),
      streakBonus: num(15),
      doublePointMultiplier: num(2),
    },
    sos: { windowMinutes: num(60), maxResponders: num(5) },
    squadMaxSize: num(8),
    store: {
      stealThresholdPct: num(75),
      stealMinSamples: num(3),
      dropDurationHours: num(24),
      dropEarlyAccessMinutes: num(60),
      volunteerDiscountPct: num(15),
      volunteerActiveDays: num(14),
      maxActiveListings: num(10),
      maxPairTradesPerWeek: num(2),
      minPrice: num(5),
      maxPrice: num(5000),
    },
    acp: {
      cpPerAcp: num(100),
      semesterCap: num(20),
      maxPerConversion: num(5),
      cooldownHours: num(24),
      minVerifiedActivities: num(3),
      tiers: {
        type: [tierSchema],
        default: () => [
          { name: 'Seedling', acp: 0 },
          { name: 'Sprout', acp: 5 },
          { name: 'Sapling', acp: 10 },
          { name: 'Evergreen', acp: 20 },
        ],
      },
    },
    charity: {
      milestoneTarget: num(50),
      milestoneCurrent: num(0),
      milestoneCycle: num(1),
      doublePointHours: num(24),
      maxPendingPerUser: num(3),
      approvedFoodTypes: { type: [{ type: String, enum: FOOD_TYPES }], default: () => [...DEFAULT_APPROVED_FOOD] },
      history: {
        type: [new Schema({ cycle: Number, target: Number, reachedAt: Date }, { _id: false })],
        default: [],
      },
    },
    events: {
      doublePointsUntil: { type: Date, default: null },
      doublePointsReason: { type: String, default: null },
    },
    limits: { reportsPerHour: num(5) },
    changeLog: {
      type: [
        new Schema(
          { by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date, changes: [{ _id: false, path: String, value: Schema.Types.Mixed }] },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

export default mongoose.model('Settings', settingsSchema);
