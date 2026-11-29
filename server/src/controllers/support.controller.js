import SupportTicket from '../models/SupportTicket.js';
import { ROLES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { send, pageMeta, skipFor } from '../utils/http.js';
import { notify, notifyRole } from '../services/notification.service.js';

const POP = [
  { path: 'sender', select: 'name email role branch avatar' },
  { path: 'repliedBy', select: 'name role' },
];

export async function createTicket(req, res) {
  const { category, priority, subject, message, reference } = req.body;
  const ticket = await SupportTicket.create({
    sender: req.user._id,
    senderRole: req.user.role,
    senderBranch: req.user.branch ?? null,
    category,
    priority,
    subject,
    message,
    reference: reference || '',
  });

  await notifyRole(ROLES.ADMIN, {
    type: 'system',
    title: `📩 New ${priority === 'urgent' ? 'URGENT ' : ''}Admin Query: ${subject}`,
    body: `${req.user.name} (${req.user.role}${req.user.branch ? ` · ${req.user.branch}` : ''}) sent a ${category.replace('_', ' ')} ticket.`,
    refId: ticket._id,
    refModel: 'SupportTicket',
  });

  await ticket.populate(POP);
  send(res, ticket, 201);
}

export async function myTickets(req, res) {
  const tickets = await SupportTicket.find({ sender: req.user._id }).sort({ createdAt: -1 }).populate(POP);
  send(res, tickets);
}

export async function listAllTickets(req, res) {
  const { page, limit, status, category } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const [items, total, openCount] = await Promise.all([
    SupportTicket.find(filter).sort({ createdAt: -1 }).skip(skipFor(page, limit)).limit(limit).populate(POP),
    SupportTicket.countDocuments(filter),
    SupportTicket.countDocuments({ status: { $in: ['open', 'in_review'] } }),
  ]);
  send(res, items, 200, { ...pageMeta(page, limit, total), openCount });
}

export async function respondTicket(req, res) {
  const { status, adminReply } = req.body;
  const ticket = await SupportTicket.findById(req.params.id);
  if (!ticket) throw new AppError('Ticket not found', 404);

  if (status) ticket.status = status;
  if (adminReply !== undefined) {
    ticket.adminReply = adminReply;
    ticket.repliedBy = req.user._id;
    ticket.repliedAt = new Date();
  }
  await ticket.save();

  await notify([ticket.sender], {
    type: 'system',
    title: `📨 Admin updated your query: ${ticket.subject}`,
    body: adminReply ? `Status: ${ticket.status.replace('_', ' ')} — "${adminReply.slice(0, 140)}"` : `Status changed to ${ticket.status.replace('_', ' ')}.`,
    refId: ticket._id,
    refModel: 'SupportTicket',
  });

  await ticket.populate(POP);
  send(res, ticket);
}
