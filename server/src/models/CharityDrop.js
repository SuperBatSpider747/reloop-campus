import mongoose from 'mongoose';
import { BRANCH_CODES, CHARITY_CATEGORIES, CHARITY_STATUS, FOOD_TYPES } from '../config/constants.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

const charityItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    qty: { type: Number, required: true, min: 1, max: 50 },
    foodType: { type: String, enum: FOOD_TYPES },
    note: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false },
);

const charityDropSchema = new Schema(
  {
    donor: { ...ref('User'), required: true, index: true },
    donorBranch: { type: String, enum: [...BRANCH_CODES, null], default: null, index: true },
    category: { type: String, enum: CHARITY_CATEGORIES, required: true },
    items: {
      type: [charityItemSchema],
      validate: [(v) => v.length >= 1 && v.length <= 20, 'Log between 1 and 20 item lines'],
    },
    kitCount: { type: Number, default: 1, min: 1, max: 10 },
    verifiedKits: { type: Number, default: 0, min: 0 },
    dropDesk: { type: String, trim: true, maxlength: 80, default: 'Campus Committee Desk' },
    note: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: Object.values(CHARITY_STATUS), default: CHARITY_STATUS.LOGGED, index: true },
    verifiedBy: ref('User'),
    verifiedAt: Date,
    verificationNote: { type: String, trim: true, maxlength: 300 },
    batchId: { ...ref('CharityBatch'), default: null, index: true },
    cpAwarded: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false, transform: (_d, ret) => { delete ret.id; return ret; } } },
);

charityDropSchema.virtual('totalItems').get(function totalItems() {
  return (this.items ?? []).reduce((sum, i) => sum + i.qty, 0);
});

export default mongoose.model('CharityDrop', charityDropSchema);
