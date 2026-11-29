import mongoose from 'mongoose';
import { BRANCH_CODES, ZONE_IDS, PRIORITIES, REPORT_STATUS, ACTIVE_REPORT_STATUSES, KUDOS } from '../config/constants.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });
const branchField = { type: String, enum: [...BRANCH_CODES, null], default: null };

const squadMemberSchema = new Schema(
  {
    user: { ...ref('User'), required: true },
    joinedAt: { type: Date, default: Date.now },
    isLeader: { type: Boolean, default: false },
    cpAwarded: { type: Number, default: 0 },
    checkInCode: { type: String, default: null },
    checkedInAt: { type: Date, default: null },
    checkedInBy: ref('User'),
  },
  { _id: false },
);

const reactionSchema = new Schema(
  {
    user: { ...ref('User'), required: true },
    type: { type: String, enum: KUDOS, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const wasteReportSchema = new Schema(
  {
    reporter: { ...ref('User'), required: true, index: true },
    branch: { ...branchField, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    landmark: { type: String, trim: true, maxlength: 120 },
    photo: { type: String, required: true },
    zone: { type: String, enum: ZONE_IDS, required: true, index: true },
    priority: { type: String, enum: PRIORITIES, required: true },
    status: { type: String, enum: Object.values(REPORT_STATUS), default: REPORT_STATUS.OPEN, index: true },

    isSos: { type: Boolean, default: false },
    sosStartedAt: { type: Date, default: null },
    sosTriggeredBy: ref('User'),
    expiresAt: { type: Date, default: null },
    maxSquadSize: { type: Number, default: 8, min: 1 },

    squad: { type: [squadMemberSchema], default: [] },
    squadName: { type: String, trim: true, maxlength: 44 },
    squadRef: ref('Squad'),

    proofPhoto: { type: String, default: null },
    proofNote: { type: String, trim: true, maxlength: 300 },
    proofSubmittedAt: { type: Date, default: null },
    proofSubmittedBy: ref('User'),
    completedBeforeExpiry: { type: Boolean, default: false },

    verifiedBy: ref('User'),
    verifiedAt: { type: Date, default: null },
    verificationNote: { type: String, trim: true, maxlength: 300 },
    resolvedByBranch: branchField,
    cpAwardedTotal: { type: Number, default: 0 },

    reactions: { type: [reactionSchema], default: [] },

    flag: {
      flaggedBy: ref('User'),
      reason: { type: String, trim: true, maxlength: 200 },
      duplicateOf: ref('WasteReport'),
      at: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false, transform: (_d, ret) => { delete ret.id; return ret; } },
    toObject: { virtuals: true },
  },
);

wasteReportSchema.index({ isSos: 1, expiresAt: 1 });
wasteReportSchema.index({ status: 1, zone: 1 });
wasteReportSchema.index({ resolvedByBranch: 1, status: 1 });
wasteReportSchema.index({ 'squad.user': 1 });
wasteReportSchema.index({ verifiedAt: -1 });

wasteReportSchema.virtual('sosLive').get(function sosLive() {
  return Boolean(this.isSos && this.expiresAt && this.expiresAt > new Date() && ACTIVE_REPORT_STATUSES.includes(this.status));
});
wasteReportSchema.virtual('secondsLeft').get(function secondsLeft() {
  return this.sosLive ? Math.floor((this.expiresAt.getTime() - Date.now()) / 1000) : 0;
});
wasteReportSchema.virtual('squadCount').get(function squadCount() {
  return this.squad?.length ?? 0;
});
wasteReportSchema.virtual('slotsLeft').get(function slotsLeft() {
  return Math.max(0, (this.maxSquadSize ?? 0) - (this.squad?.length ?? 0));
});

export default mongoose.model('WasteReport', wasteReportSchema);
