import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLE_VALUES, ROLES, BRANCH_CODES, BADGE_KEYS } from '../config/constants.js';
import { computeAura } from '../utils/aura.js';

const { Schema } = mongoose;
const counter = { type: Number, default: 0, min: 0 };

const badgeSchema = new Schema(
  {
    key: { type: String, enum: BADGE_KEYS, required: true },
    earnedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ROLE_VALUES, default: ROLES.STUDENT, index: true },
    branch: {
      type: String,
      enum: [...BRANCH_CODES, null],
      default: null,
      index: true,
      validate: {
        validator(v) { return this.role === ROLES.ADMIN || Boolean(v); },
        message: 'Branch is required for students and branch incharges',
      },
    },
    avatar: { type: String, default: 'sprout', maxlength: 30 },

    cpBalance: { type: Number, default: 0, min: 0 },
    acpEligibleCp: { type: Number, default: 0, min: 0 },
    lifetimeCp: { type: Number, default: 0, min: 0 },
    acpEarned: { type: Number, default: 0, min: 0 },
    acpSemester: {
      key: { type: String, default: null },
      earned: { type: Number, default: 0 },
    },
    lastAcpConversionAt: { type: Date, default: null },

    streak: {
      current: counter,
      longest: counter,
      lastActiveDay: { type: String, default: null },
    },
    badges: { type: [badgeSchema], default: [] },
    activeTitle: { type: String, default: null, maxlength: 40 },
    stats: {
      reports: counter,
      cleanups: counter,
      sosResponses: counter,
      listings: counter,
      sales: counter,
      purchases: counter,
      charityDrops: counter,
    },
    combo: {
      weekKey: { type: String, default: null },
      cleanup: { type: Boolean, default: false },
      listing: { type: Boolean, default: false },
      charity: { type: Boolean, default: false },
      completedAt: { type: Date, default: null },
    },
    wishlist: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 40 }],
      default: [],
      validate: [(v) => v.length <= 15, 'Wishlist holds max 15 keywords'],
    },
    isActive: { type: Boolean, default: true },
    lastSeenAt: { type: Date, default: null },
    loginCount: { type: Number, default: 0, min: 0 },
    lastLoginAt: { type: Date, default: null },
    lastLoginIp: { type: String, default: null },
    lastDevice: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.id;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

userSchema.index({ role: 1, branch: 1 });
userSchema.index({ wishlist: 1 });

userSchema.virtual('auraTitle').get(function auraTitle() {
  return computeAura(this.badges, this.activeTitle).auraTitle;
});
userSchema.virtual('unlockedTitles').get(function unlockedTitles() {
  return computeAura(this.badges, this.activeTitle).unlockedTitles;
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export default mongoose.model('User', userSchema);
