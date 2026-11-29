import mongoose from 'mongoose';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

export const FORUM_CHANNELS = ['general', 'squad_rally', 'eco_ideas', 'store_iso', 'shoutouts'];

const replySchema = new Schema(
  {
    author: { ...ref('User'), required: true },
    body: { type: String, required: true, trim: true, maxlength: 400 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const forumPostSchema = new Schema(
  {
    author: { ...ref('User'), required: true, index: true },
    channel: { type: String, enum: FORUM_CHANNELS, default: 'general', index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    tags: { type: [{ type: String, trim: true, lowercase: true, maxlength: 24 }], default: [] },
    pinned: { type: Boolean, default: false },
    cheers: { type: [ref('User')], default: [] },
    replies: { type: [replySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false, transform: (_d, ret) => { delete ret.id; return ret; } },
  },
);

forumPostSchema.index({ pinned: -1, createdAt: -1 });

export default mongoose.model('ForumPost', forumPostSchema);
