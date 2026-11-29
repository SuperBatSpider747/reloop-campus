import mongoose from 'mongoose';

const { Schema } = mongoose;

const loginEventSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    role: { type: String, default: null },
    branch: { type: String, default: null },
    eventType: { type: String, enum: ['login_success', 'login_failed', 'register'], required: true, index: true },
    reason: { type: String, maxlength: 160, default: '' },
    ip: { type: String, maxlength: 64, default: 'unknown' },
    userAgent: { type: String, maxlength: 300, default: '' },
    device: { type: String, enum: ['Mobile', 'Tablet', 'Desktop', 'Unknown'], default: 'Desktop' },
    browser: { type: String, maxlength: 40, default: 'Other' },
    os: { type: String, maxlength: 40, default: 'Other' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { versionKey: false } },
);

loginEventSchema.index({ createdAt: -1 });
loginEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export default mongoose.model('LoginEvent', loginEventSchema);
