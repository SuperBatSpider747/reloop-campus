import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { TX_TYPES } from '../config/constants.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const { Schema } = mongoose;

export function stableStringify(value) {
  if (value === null || value === undefined) return 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value instanceof mongoose.Types.ObjectId) return JSON.stringify(String(value));
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Immutable, HMAC-signed, gap-free (via `seq`) point ledger.
 * Every CP movement in the system is one row here; balances are a cache of this table.
 */
const pointTransactionSchema = new Schema(
  {
    seq: { type: Number, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    branch: { type: String, default: null, index: true },
    type: { type: String, enum: TX_TYPES, required: true, index: true },
    amount: {
      type: Number,
      required: true,
      validate: { validator: (v) => Number.isInteger(v) && v !== 0, message: 'Amount must be a non-zero integer' },
    },
    balanceAfter: { type: Number, default: null },
    refId: { type: Schema.Types.ObjectId, default: null, index: true },
    refModel: { type: String, enum: ['WasteReport', 'StoreItem', 'CharityDrop', 'User', null], default: null },
    note: { type: String, maxlength: 280, default: '' },
    meta: { type: Schema.Types.Mixed, default: null },
    acpEligible: { type: Boolean, default: false },
    weekKey: { type: String, index: true },
    semesterKey: { type: String, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdAt: { type: Date, required: true, immutable: true, index: true },
    hash: { type: String, required: true },
  },
  { versionKey: false, minimize: false, toJSON: { versionKey: false } },
);

pointTransactionSchema.index({ user: 1, createdAt: -1 });
pointTransactionSchema.index({ type: 1, createdAt: -1, branch: 1 });

pointTransactionSchema.statics.computeHash = function computeHash(tx) {
  const canonical = [
    tx.seq,
    String(tx.user),
    tx.branch ?? '',
    tx.type,
    tx.amount,
    tx.balanceAfter ?? '',
    tx.refId ? String(tx.refId) : '',
    tx.refModel ?? '',
    tx.note ?? '',
    stableStringify(tx.meta ?? null),
    new Date(tx.createdAt).toISOString(),
  ].join('|');
  return crypto.createHmac('sha256', env.ledgerSecret).update(canonical).digest('hex');
};

const immutable = async function blockMutation() {
  throw new AppError('Ledger entries are immutable 🔒 — post a compensating transaction instead', 403);
};
for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  pointTransactionSchema.pre(op, { document: true, query: true }, immutable);
}
pointTransactionSchema.pre('save', async function onlyInsert() {
  if (!this.isNew) throw new AppError('Ledger entries are immutable 🔒', 403);
});

export default mongoose.model('PointTransaction', pointTransactionSchema);
