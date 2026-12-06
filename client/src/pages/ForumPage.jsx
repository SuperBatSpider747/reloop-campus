import { useCallback, useEffect, useState } from 'react';
import {
  Heart,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { forumApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import Mascot from '../components/Mascot';
import { AvatarSticker, Button, Card, EmptyState, Modal, Pill, Skeleton, timeAgo } from '../components/UI';

const CHANNELS = [
  { id: '', label: 'All Lounge', emoji: '🌿' },
  { id: 'general', label: 'General Chat', emoji: '💬' },
  { id: 'squad_rally', label: 'Squad Rally', emoji: '🧹' },
  { id: 'eco_ideas', label: 'Eco Ideas', emoji: '💡' },
  { id: 'store_iso', label: 'Store ISO', emoji: '🛍️' },
  { id: 'shoutouts', label: 'Shoutouts', emoji: '🌸' },
];

const LOUNGE_EMOJIS = ['🌱', '🌿', '🌸', '🌻', '♻️', '🌍', '🔥', '🎉', '💪', '👏', '🙌', '✨', '💡', '🤝', '📣', '🧹', '🛍️', '🎁', '💚', '🏆'];
const QUICK_REPLY_EMOJIS = ['🌿', '🔥', '👏', '💚', '🎉', '🙌', '✨', '🧹'];

export default function ForumPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isStaff = ['incharge', 'admin'].includes(user.role);

  const [posts, setPosts] = useState([]);
  const [channel, setChannel] = useState('');
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q, 220);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [expanded, setExpanded] = useState({});

  // Compose Modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [form, setForm] = useState({ channel: 'general', title: '', body: '', tagsText: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await forumApi.list({ channel: channel || undefined, q: debouncedQ || undefined, limit: 30 });
      setPosts(res.data || []);
    } catch (err) {
      toast.error('Could not load Eco Lounge', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [channel, debouncedQ, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const tags = form.tagsText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length >= 2)
        .slice(0, 5);
      await forumApi.create({ channel: form.channel, title: form.title, body: form.body, tags });
      toast.celebrate('Posted to the Eco Lounge! 🌿', 'Campus can now cheer & reply.');
      setComposeOpen(false);
      setForm({ channel: 'general', title: '', body: '', tagsText: '' });
      await load();
    } catch (err) {
      toast.error('Post failed', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheer(id) {
    // Optimistic 0ms heart toggle
    setPosts((prev) =>
      prev.map((p) =>
        p._id === id
          ? { ...p, cheeredByMe: !p.cheeredByMe, cheerCount: Math.max(0, (p.cheerCount ?? 0) + (p.cheeredByMe ? -1 : 1)) }
          : p,
      ),
    );
    try {
      const res = await forumApi.cheer(id);
      setPosts((prev) =>
        prev.map((p) => (p._id === id ? { ...p, cheeredByMe: res.data.cheeredByMe, cheerCount: res.data.cheerCount } : p)),
      );
    } catch (err) {
      toast.error('Cheer failed', apiError(err));
      load();
    }
  }

  async function handleReply(e, postId) {
    e.preventDefault();
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    try {
      const res = await forumApi.reply(postId, text);
      setPosts((prev) => prev.map((p) => (p._id === postId ? res.data : p)));
      setReplyDrafts((d) => ({ ...d, [postId]: '' }));
      setExpanded((ex) => ({ ...ex, [postId]: true }));
    } catch (err) {
      toast.error('Reply failed', apiError(err));
    }
  }

  async function handlePin(postId) {
    try {
      await forumApi.pin(postId);
      await load();
    } catch (err) {
      toast.error('Pin failed', apiError(err));
    }
  }

  async function handleDelete(postId) {
    try {
      await forumApi.remove(postId);
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.info('Post removed');
    } catch (err) {
      toast.error('Delete failed', apiError(err));
    }
  }

  return (
    <div className="space-y-5">
      {/* Lounge Hero */}
      <Card className="p-5 sm:p-6 bg-gradient-to-r from-white via-white to-eco-soft/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Mascot mood="happy" size={58} float className="shrink-0" />
          <div>
            <Pill tone="eco">🌿 Public Campus Forum</Pill>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1">ReLoop Eco Lounge</h1>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Chat openly, organize cross-branch sweeps, pitch zero-waste ideas & cheer on fellow students.
            </p>
          </div>
        </div>
        <Button size="lg" onClick={() => setComposeOpen(true)} className="w-full md:w-auto shrink-0">
          <Plus className="w-4 h-4" /> New Post
        </Button>
      </Card>

      {/* Channels + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setChannel(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                channel === c.id ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
              }`}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-56">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search discussions..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-line bg-white text-xs"
          />
        </div>
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          mood="happy"
          title="Quiet in this corner of the lounge"
          body="Start a friendly conversation, rally a squad, or drop a shoutout!"
          action={<Button onClick={() => setComposeOpen(true)}>Start Discussion</Button>}
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const ch = CHANNELS.find((c) => c.id === post.channel) || CHANNELS[1];
            const canDelete = String(post.author?._id) === String(user._id) || user.role === 'admin';
            const showReplies = expanded[post._id] ?? post.replies.length <= 2;

            return (
              <Card key={post._id} className={`p-5 space-y-3.5 ${post.pinned ? 'border-eco/40 bg-gradient-to-br from-eco-soft/25 via-white to-white' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarSticker name={post.author?.name || '?'} color={post.author?.role === 'admin' ? '#111827' : '#16A34A'} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-ink">{post.author?.name}</span>
                        {post.author?.branch && <Pill tone="neutral" className="!text-[10px] !py-0.5">{post.author.branch}</Pill>}
                        {post.author?.role !== 'student' && (
                          <Pill tone={post.author?.role === 'admin' ? 'ink' : 'hot'} className="!text-[10px] !py-0.5">
                            {post.author?.role}
                          </Pill>
                        )}
                        <span className="text-[11px] text-muted">· {timeAgo(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {post.pinned && <Pill tone="eco" className="!text-[10px]"><Pin className="w-3 h-3" /> Pinned</Pill>}
                    <Pill tone="lime" className="!text-[10px]">{ch.emoji} {ch.label}</Pill>
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-ink">{post.title}</h3>
                  <p className="text-sm text-ink/85 mt-1 leading-relaxed whitespace-pre-line">{post.body}</p>
                  {post.tags?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {post.tags.map((tag) => (
                        <span key={tag} className="text-[11px] font-semibold text-eco-dark bg-eco-soft/60 px-2 py-0.5 rounded-full">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action Strip */}
                <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCheer(post._id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                        post.cheeredByMe ? 'bg-eco text-white border-eco' : 'bg-canvas text-ink border-line hover:border-eco/40'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${post.cheeredByMe ? 'fill-white' : ''}`} />
                      Cheer · <span className="tabular-nums">{post.cheerCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpanded((ex) => ({ ...ex, [post._id]: !showReplies }))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-canvas text-muted hover:text-ink border border-line cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => handlePin(post._id)}
                        className="p-1.5 rounded-lg text-muted hover:text-eco cursor-pointer"
                        title={post.pinned ? 'Unpin' : 'Pin announcement'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(post._id)}
                        className="p-1.5 rounded-lg text-muted hover:text-urgent cursor-pointer"
                        title="Delete post"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Replies Thread */}
                {showReplies && (
                  <div className="space-y-2.5 pt-2">
                    {post.replies.map((rep) => (
                      <div key={rep._id} className="p-3 rounded-2xl bg-canvas border border-line text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            {rep.author?.name}{' '}
                            {rep.author?.branch && <span className="text-muted font-normal">({rep.author.branch})</span>}
                          </span>
                          <span className="text-[10px] text-muted">{timeAgo(rep.createdAt)}</span>
                        </div>
                        <p className="text-ink/90 mt-1 leading-relaxed">{rep.body}</p>
                      </div>
                    ))}
                    <div className="flex items-center gap-1 flex-wrap">
                      {QUICK_REPLY_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setReplyDrafts((d) => ({ ...d, [post._id]: `${d[post._id] || ''}${em}` }))}
                          className="w-7 h-7 rounded-lg bg-canvas border border-line hover:border-eco/50 hover:scale-110 transition-all text-sm flex items-center justify-center cursor-pointer"
                          title={`Insert ${em}`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={(e) => handleReply(e, post._id)} className="flex gap-2">
                      <input
                        value={replyDrafts[post._id] || ''}
                        onChange={(e) => setReplyDrafts((d) => ({ ...d, [post._id]: e.target.value }))}
                        placeholder="Write a kind reply..."
                        className="flex-1 px-3.5 py-2 rounded-xl border border-line bg-canvas text-xs"
                      />
                      <Button size="sm" type="submit">
                        <Send className="w-3.5 h-3.5" /> Reply
                      </Button>
                    </form>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Compose Post Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Start a Conversation 🌿"
        subtitle="Keep it encouraging, constructive, and welcoming for every branch."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {CHANNELS.filter((c) => c.id).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setForm((p) => ({ ...p, channel: c.id }))}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                  form.channel === c.id ? 'bg-eco text-white border-eco' : 'bg-canvas text-ink border-line'
                }`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
          <input
            required
            minLength={3}
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Catchy title..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />
          <textarea
            required
            minLength={4}
            rows={4}
            value={form.body}
            onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
            placeholder="Share your idea, rally a squad, or shout someone out!"
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-muted">Tap to add emojis to your post:</p>
            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-canvas border border-line">
              {LOUNGE_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, body: `${p.body}${em}` }))}
                  className="w-8 h-8 rounded-lg bg-white border border-line hover:border-eco hover:scale-110 transition-all text-base flex items-center justify-center cursor-pointer"
                  title={`Add ${em}`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
          <input
            value={form.tagsText}
            onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
            placeholder="Tags separated by comma (optional, e.g. lake-trail, zero-waste)"
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-canvas text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Posting...' : 'Publish Post'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
