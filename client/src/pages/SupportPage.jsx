import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LifeBuoy,
  MessageSquareText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { supportApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import ThoughtNote from '../components/ThoughtNote';
import { Button, Card, EmptyState, Pill, Skeleton, timeAgo } from '../components/UI';

const CATEGORIES = [
  { id: 'complaint', label: 'Official Complaint', emoji: '⚖️' },
  { id: 'cp_dispute', label: 'CP / ACP Query', emoji: '🪙' },
  { id: 'feature_request', label: 'Request / Supplies', emoji: '📦' },
  { id: 'bug', label: 'Technical Issue', emoji: '🛠️' },
  { id: 'other', label: 'General Query', emoji: '📩' },
];

const STATUS_META = {
  open: { label: 'Submitted', tone: 'hot' },
  in_review: { label: 'In Review', tone: 'sky' },
  resolved: { label: 'Resolved', tone: 'eco' },
  closed: { label: 'Closed', tone: 'neutral' },
};

export default function SupportPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    category: 'complaint',
    priority: 'normal',
    subject: '',
    message: '',
    reference: '',
  });

  const load = useCallback(async () => {
    try {
      const res = await supportApi.mine();
      setTickets(res.data || []);
    } catch (err) {
      toast.error('Failed to load your tickets', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await supportApi.create(form);
      toast.celebrate('Official ticket sent to Campus Admin 📩', 'Only you and Campus Admin can view this — you will be notified on reply.');
      setForm({ category: 'complaint', priority: 'normal', subject: '', message: '', reference: '' });
      await load();
    } catch (err) {
      toast.error('Could not send query', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <ThoughtNote id="support-tip" emoji="🔒" title="Private official channel">
        Unlike the public Eco Lounge, queries sent here go <strong>privately and directly to Campus Admin</strong> — use this for unfairness reports, CP/ACP disputes, supply requests, or official concerns.
      </ThoughtNote>

      <Card className="p-5 sm:p-6 bg-gradient-to-r from-white via-white to-eco-soft/45 flex items-center gap-4">
        <Mascot mood="cool" size={60} float className="shrink-0" />
        <div>
          <Pill tone="eco"><LifeBuoy className="w-3.5 h-3.5" /> Official Admin Desk</Pill>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1">Send a Query, Complaint or Request 📩</h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Signed in as <strong>{user.name}</strong> ({user.role}{user.branch ? ` · ${user.branch}` : ''}). Track every official Admin reply below.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Official Submission Form */}
        <Card className="lg:col-span-5 p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
            <Send className="w-4 h-4 text-eco" /> New Official Ticket
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">Category</label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, category: c.id }))}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      form.category === c.id ? 'bg-ink text-white border-ink' : 'bg-canvas text-ink border-line'
                    }`}
                  >
                    {c.emoji} {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Subject</label>
              <input
                required
                minLength={4}
                maxLength={120}
                value={form.subject}
                onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                placeholder="e.g. Report unfair rejection / Request cleanup gloves"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-xs font-bold"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="urgent">🚨 Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink mb-1">Reference (optional)</label>
                <input
                  value={form.reference}
                  onChange={(e) => setForm((p) => ({ ...p, reference: e.target.value }))}
                  placeholder="Zone, item, or report"
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Details</label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={form.message}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Explain clearly what happened or what you need from Campus Admin..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
              />
            </div>

            <Button type="submit" size="lg" disabled={submitting} className="w-full">
              <Send className="w-4 h-4" /> {submitting ? 'Sending...' : 'Submit Officially to Admin'}
            </Button>
          </form>
        </Card>

        {/* My Tickets Tracker */}
        <Card className="lg:col-span-7 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 text-eco" /> My Submitted Queries ({tickets.length})
            </h2>
          </div>

          {loading ? (
            <Skeleton className="h-52" />
          ) : tickets.length === 0 ? (
            <EmptyState
              mood="happy"
              title="No official queries yet"
              body="Everything running smoothly? If you ever need Admin help or want to file an official report, use the form on the left."
            />
          ) : (
            <div className="space-y-3.5">
              {tickets.map((tk) => {
                const st = STATUS_META[tk.status] || STATUS_META.open;
                const cat = CATEGORIES.find((c) => c.id === tk.category) || CATEGORIES[4];
                return (
                  <div key={tk._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-2.5">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Pill tone={st.tone}>{st.label}</Pill>
                        <Pill tone="neutral" className="!text-[10px]">{cat.emoji} {cat.label}</Pill>
                        {tk.priority === 'urgent' && <Pill tone="urgent" className="!text-[10px]">Urgent</Pill>}
                      </div>
                      <span className="text-[11px] text-muted inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {timeAgo(tk.createdAt)}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-ink">{tk.subject}</h3>
                    <p className="text-xs text-muted leading-relaxed whitespace-pre-line">{tk.message}</p>
                    {tk.reference && <p className="text-[11px] font-mono text-eco-dark">Ref: {tk.reference}</p>}

                    {tk.adminReply && (
                      <div className="mt-2 p-3 rounded-xl bg-eco-soft/50 border border-eco/25 space-y-1">
                        <p className="text-[11px] font-extrabold text-eco-dark inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Official Admin Reply ({tk.repliedBy?.name || 'Admin'} · {timeAgo(tk.repliedAt)})
                        </p>
                        <p className="text-xs text-ink leading-relaxed">{tk.adminReply}</p>
                      </div>
                    )}
                    {tk.status === 'resolved' && !tk.adminReply && (
                      <p className="text-xs font-bold text-eco inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Marked resolved by Campus Admin
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
