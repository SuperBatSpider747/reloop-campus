import mongoose from 'mongoose';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

const charityBatchSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    ngoName: { type: String, required: true, trim: true, maxlength: 80 },
    ngoContact: { type: String, trim: true, maxlength: 120 },
    category: { type: String, enum: ['clothes', 'food', 'mixed'], default: 'mixed' },
    drops: [ref('CharityDrop')],
    totals: {
      drops: { type: Number, default: 0 },
      items: { type: Number, default: 0 },
      kits: { type: Number, default: 0 },
    },
    status: { type: String, enum: ['ready', 'handed_over'], default: 'ready', index: true },
    createdBy: ref('User'),
    handedOverAt: Date,
    handedOverBy: ref('User'),
    receiptNote: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

export default mongoose.model('CharityBatch', charityBatchSchema);
