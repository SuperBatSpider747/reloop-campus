import mongoose from 'mongoose';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

export const TICKET_CATEGORIES = ['complaint', 'cp_dispute', 'feature_request', 'bug', 'other'];
export const TICKET_STATUSES = ['open', 'in_review', 'resolved', 'closed'];
export const TICKET_PRIORITIES = ['low', 'normal', 'urgent'];

const supportTicketSchema = new Schema(
  {
    sender: { ...ref('User'), required: true, index: true },
    senderRole: { type: String, required: true },
    senderBranch: { type: String, default: null },
    category: { type: String, enum: TICKET_CATEGORIES, default: 'other', index: true },
    priority: { type: String, enum: TICKET_PRIORITIES, default: 'normal' },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    reference: { type: String, trim: true, maxlength: 120, default: '' },
    status: { type: String, enum: TICKET_STATUSES, default: 'open', index: true },
    adminReply: { type: String, trim: true, maxlength: 1500, default: '' },
    repliedBy: ref('User'),
    repliedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

supportTicketSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('SupportTicket', supportTicketSchema);
