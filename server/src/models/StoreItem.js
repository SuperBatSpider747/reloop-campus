import mongoose from 'mongoose';
import { BRANCH_CODES, STORE_CATEGORY_IDS, ITEM_CONDITIONS, ITEM_STATUS } from '../config/constants.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

const storeItemSchema = new Schema(
  {
    seller: { ...ref('User'), required: true, index: true },
    sellerBranch: { type: String, enum: [...BRANCH_CODES, null], default: null },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 600, default: '' },
    category: { type: String, enum: STORE_CATEGORY_IDS, required: true, index: true },
    condition: { type: String, enum: ITEM_CONDITIONS, default: 'good' },
    photos: { type: [String], default: [], validate: [(v) => v.length <= 4, 'Max 4 photos'] },
    cpPrice: { type: Number, required: true, min: 1, max: 100000 },

    isSteal: { type: Boolean, default: false, index: true },
    categoryAvgAtListing: { type: Number, default: null },

    isDropOfDay: { type: Boolean, default: false, index: true },
    drop: {
      startsAt: Date,
      endsAt: Date,
      earlyAccessEndsAt: Date,
      volunteerDiscountPct: { type: Number, min: 0, max: 90 },
      featuredBy: ref('User'),
    },

    status: { type: String, enum: Object.values(ITEM_STATUS), default: ITEM_STATUS.AVAILABLE, index: true },
    buyer: { ...ref('User'), index: true },
    claimedAt: Date,
    soldAt: Date,
    handoverCode: { type: String, select: false },
    meetup: {
      location: { type: String, trim: true, maxlength: 120 },
      time: Date,
    },
    escrow: {
      amount: Number,
      heldAt: Date,
      releasedAt: Date,
      refundedAt: Date,
      holdTx: ref('PointTransaction'),
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_d, ret) => {
        delete ret.id;
        delete ret.handoverCode;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

storeItemSchema.index({ title: 'text', description: 'text' });
storeItemSchema.index({ status: 1, category: 1, createdAt: -1 });
storeItemSchema.index({ seller: 1, buyer: 1, claimedAt: -1 });

storeItemSchema.virtual('dropLive').get(function dropLive() {
  const now = new Date();
  return Boolean(this.isDropOfDay && this.drop?.startsAt <= now && this.drop?.endsAt > now);
});
storeItemSchema.virtual('earlyAccessLive').get(function earlyAccessLive() {
  return Boolean(this.dropLive && this.drop?.earlyAccessEndsAt > new Date());
});

export default mongoose.model('StoreItem', storeItemSchema);
