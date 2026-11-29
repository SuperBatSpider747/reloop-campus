import mongoose from 'mongoose';
import { ZONE_IDS } from '../config/constants.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

const applicationSchema = new Schema(
  {
    user: { ...ref('User'), required: true },
    message: { type: String, trim: true, maxlength: 220, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    appliedAt: { type: Date, default: Date.now },
    reviewedBy: ref('User'),
    reviewedAt: Date,
  },
  { _id: false },
);

const squadSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 44 },
    tagline: { type: String, trim: true, maxlength: 140, default: 'Keeping campus blooming together' },
    emblem: { type: String, default: '🌿', maxlength: 12 },
    accentColor: { type: String, default: '#16A34A', maxlength: 20 },
    homeZone: { type: String, enum: [...ZONE_IDS, null], default: null },
    isOpen: { type: Boolean, default: true },
    maxMembers: { type: Number, default: 10, min: 2, max: 10 },
    leader: { ...ref('User'), required: true, index: true },
    members: {
      type: [
        new Schema(
          {
            user: { ...ref('User'), required: true },
            role: { type: String, enum: ['leader', 'co-lead', 'member'], default: 'member' },
            joinedAt: { type: Date, default: Date.now },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    applications: { type: [applicationSchema], default: [] },
    stats: {
      cleanups: { type: Number, default: 0, min: 0 },
      totalCp: { type: Number, default: 0, min: 0 },
      sosClutches: { type: Number, default: 0, min: 0 },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false, transform: (_d, ret) => { delete ret.id; return ret; } },
  },
);

squadSchema.index({ 'members.user': 1 });
squadSchema.index({ 'stats.totalCp': -1, 'stats.cleanups': -1 });

squadSchema.virtual('tier').get(function tier() {
  const c = this.stats?.cleanups ?? 0;
  if (c >= 15) return { name: 'Forest Legends', emoji: '🌳' };
  if (c >= 8) return { name: 'Canopy Guardians', emoji: '🌿' };
  if (c >= 3) return { name: 'Bloom Collective', emoji: '🌻' };
  return { name: 'Seedling Crew', emoji: '🌱' };
});

export default mongoose.model('Squad', squadSchema);
