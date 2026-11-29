import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HeartHandshake,
  LogOut,
  Plus,
  Send,
  Sparkles,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { squadsApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import ThoughtNote from '../components/ThoughtNote';
import { AvatarSticker, Button, Card, EmptyState, Modal, Pill, Skeleton } from '../components/UI';

const EMBLEMS = ['🌻', '🌿', '🪷', '🌸', '🪴', '🌷', '🌼', '🍀'];
const COLORS = ['#16A34A', '#0EA5E9', '#F97316', '#A855F7', '#EAB308', '#EC4899'];

export default function SquadsPage() {
  const { user, meta } = useAuth();
  const toast = useToast();
  const isStudent = user.role === 'student';

  const [squads, setSquads] = useState([]);
  const [filter, setFilter] = useState('all'); // all | open | mine
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', tagline: '', emblem: '🌻', accentColor: '#16A34A', homeZone: 'north-gate', isOpen: true, maxMembers: 10 });
  const [submitting, setSubmitting] = useState(false);

  // Apply Modal (for approval-based squads)
  const [applyTarget, setApplyTarget] = useState(null);
  const [applyMsg, setApplyMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await squadsApi.list();
      setSquads(res.data || []);
    } catch (err) {
      toast.error('Failed to load squads', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await squadsApi.create(form);
      toast.celebrate(`${form.emblem} ${form.name} is live!`, 'Invite friends from any branch to clean together & earn +15% Team Synergy.');
      setCreateOpen(false);
      setForm({ name: '', tagline: '', emblem: '🌻', accentColor: '#16A34A', homeZone: 'north-gate', isOpen: true });
      await load();
    } catch (err) {
      toast.error('Could not create squad', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinOrApply(squad, message = '') {
    setBusyId(squad._id);
    try {
      const res = await squadsApi.apply(squad._id, message);
      if (res.data.joined) {
        toast.celebrate(`Welcome to ${squad.name}! ${squad.emblem}`, 'Cleanups with your squadmates unlock +15% Team Synergy CP.');
      } else {
        toast.success(`Application sent to ${squad.name} 🌱`, 'The squad leader will review your note soon.');
      }
      setApplyTarget(null);
      setApplyMsg('');
      await load();
    } catch (err) {
      toast.error('Action failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReview(squadId, applicantId, approve) {
    setBusyId(`${squadId}-${applicantId}`);
    try {
      await squadsApi.review(squadId, { applicantId, approve });
      toast[approve ? 'celebrate' : 'info'](approve ? 'New teammate welcomed! 🌸' : 'Application declined');
      await load();
    } catch (err) {
      toast.error('Review failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeave(squad) {
    setBusyId(squad._id);
    try {
      await squadsApi.leave(squad._id);
      toast.info(`Left ${squad.name}`);
      await load();
    } catch (err) {
      toast.error('Could not leave squad', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  const totalTeamCleanups = squads.reduce((s, q) => s + (q.stats?.cleanups ?? 0), 0);
  const zones = meta?.zones || [];
  const mySquad = squads.find((sq) => sq.isMember) || null;
  const visibleSquads = squads.filter((sq) => {
    if (filter === 'open') return sq.memberCount < (sq.maxMembers || 10) && !sq.isMember;
    if (filter === 'mine') return sq.isMember;
    return true;
  });

  return (
    <div className="space-y-5">
      <ThoughtNote id="squads-tip" emoji="🌻" title="1 squad at a time · up to 10 members">
        Every student can belong to <strong>1 Cleanup Squad at a time</strong> (mixed across all branches, max 10 members). Cleaning with 2+ squadmates unlocks <strong>+15% Squad Synergy CP</strong> — and you can leave anytime to switch!
      </ThoughtNote>

      {/* Unity Hero Banner */}
      <Card className="p-5 sm:p-6 bg-gradient-to-r from-eco-soft/60 via-white to-lime-soft/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot mood="celebrate" size={64} float className="shrink-0" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone="eco"><HeartHandshake className="w-3.5 h-3.5" /> All Branches Mixed</Pill>
              <Pill tone="lime"><Zap className="w-3.5 h-3.5" /> +15% Squad Synergy CP</Pill>
              <Pill tone="neutral">1 Squad / Student · Max 10 · {totalTeamCleanups} Cleanups</Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1.5">Campus Cleanup Squads 🌿</h1>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Join any existing squad with open spots instead of sweeping solo — grow your crew’s prominence together.
            </p>
          </div>
        </div>
        {isStudent && (
          <Button
            size="lg"
            disabled={Boolean(mySquad)}
            title={mySquad ? `Leave ${mySquad.name} first to create a new squad` : 'Start a new mixed-branch squad'}
            onClick={() => setCreateOpen(true)}
            className="w-full md:w-auto shrink-0"
          >
            <Plus className="w-4 h-4" /> {mySquad ? `In ${mySquad.name}` : 'Start a Squad'}
          </Button>
        )}
      </Card>

      {/* Active Squad Banner (when student is already in their 1 squad) */}
      {isStudent && mySquad && (
        <Card className="p-4 border-eco/40 bg-eco-soft/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-2xl shrink-0">{mySquad.emblem}</span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-eco-dark">
                Your Active Squad: {mySquad.name} ({mySquad.memberCount}/{mySquad.maxMembers || 10} members)
              </p>
              <p className="text-[11px] text-muted">
                Each student can only be in 1 squad at a time. Want to switch? Leave this squad anytime.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => handleLeave(mySquad)} disabled={busyId === mySquad._id} className="shrink-0">
            <LogOut className="w-3.5 h-3.5" /> Leave Squad
          </Button>
        </Card>
      )}

      {/* Squad Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All Squads (${squads.length})` },
          { id: 'open', label: `Open Spots Available (${squads.filter((q) => q.memberCount < (q.maxMembers || 10) && !q.isMember).length})` },
          ...(isStudent ? [{ id: 'mine', label: `My Squads (${squads.filter((q) => q.isMember).length})` }] : []),
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              filter === f.id ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Skeleton className="h-60" />
          <Skeleton className="h-60" />
        </div>
      ) : visibleSquads.length === 0 ? (
        <EmptyState
          mood="happy"
          title={filter === 'mine' ? 'You haven’t joined a squad yet' : 'No squads match this filter'}
          body="Join an existing mixed-branch squad with open spots or start a new one!"
          action={
            filter !== 'all' ? (
              <Button variant="outline" onClick={() => setFilter('all')}>Show All Squads</Button>
            ) : (
              isStudent && <Button onClick={() => setCreateOpen(true)}>Start a Squad</Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleSquads.map((sq, idx) => {
            const cap = sq.maxMembers || 10;
            const spotsLeft = Math.max(0, cap - sq.memberCount);
            return (
            <Card key={sq._id} hover className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-2xl text-2xl flex items-center justify-center shrink-0 border border-black/10 shadow-xs"
                      style={{ backgroundColor: `${sq.accentColor}22` }}
                    >
                      {sq.emblem}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-base font-extrabold text-ink truncate">{sq.name}</h3>
                        {idx === 0 && <Pill tone="hot" className="!text-[10px]">👑 #1 Prominent</Pill>}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <Pill tone="lime" className="!text-[10px]">{sq.tier?.emoji} {sq.tier?.name}</Pill>
                        <Pill tone={sq.isOpen ? 'eco' : 'neutral'} className="!text-[10px]">
                          {sq.isOpen ? 'Open Join' : 'Apply to Join'}
                        </Pill>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-base font-extrabold text-eco">{sq.stats?.totalCp ?? 0} CP</p>
                    <p className="text-[10px] text-muted">{sq.stats?.cleanups ?? 0} cleanups</p>
                  </div>
                </div>

                <p className="text-xs text-muted leading-relaxed">{sq.tagline}</p>

                {/* Member Avatar Strip showing Cross-Branch Unity */}
                <div className="p-3 rounded-2xl bg-canvas border border-line flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-ink inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-eco" /> {sq.memberCount}/{sq.maxMembers}
                    </span>
                    <div className="flex -space-x-2">
                      {(sq.members || []).slice(0, 6).map((m) => (
                        <AvatarSticker key={m.user?._id} name={m.user?.name || '?'} color={sq.accentColor} size="sm" />
                      ))}
                    </div>
                    <span className="text-[10px] text-muted">
                      {[...new Set((sq.members || []).map((m) => m.user?.branch).filter(Boolean))].join(' · ') || 'Campus'}
                    </span>
                  </div>
                  {sq.homeZone && <Pill tone="neutral" className="!text-[10px]">📍 {sq.homeZone}</Pill>}
                </div>

                {/* Pending Applications (Visible to Squad Leader) */}
                {sq.isLeader && sq.applications?.length > 0 && (
                  <div className="p-3 rounded-2xl bg-hot-soft/45 border border-hot/25 space-y-2">
                    <p className="text-[11px] font-extrabold text-hot">
                      Pending Applications ({sq.applications.length})
                    </p>
                    {sq.applications.map((app) => (
                      <div key={app.user?._id} className="p-2.5 rounded-xl bg-white border border-line flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-ink truncate">
                            {app.user?.name} <span className="text-muted font-normal">({app.user?.branch})</span>
                          </p>
                          {app.message && <p className="text-[11px] text-muted line-clamp-1">“{app.message}”</p>}
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <Button size="sm" onClick={() => handleReview(sq._id, app.user._id, true)} disabled={busyId === `${sq._id}-${app.user._id}`}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleReview(sq._id, app.user._id, false)} disabled={busyId === `${sq._id}-${app.user._id}`}>
                            <XCircle className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Footer */}
              {isStudent && (
                <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                  {sq.isMember ? (
                    <>
                      <Pill tone="eco"><Sparkles className="w-3.5 h-3.5" /> Your Active Squad</Pill>
                      <Button size="sm" variant="ghost" onClick={() => handleLeave(sq)} disabled={busyId === sq._id}>
                        <LogOut className="w-3.5 h-3.5" /> Leave
                      </Button>
                    </>
                  ) : mySquad ? (
                    <Pill tone="neutral" className="w-full justify-center py-2">
                      Leave {mySquad.name} first to join ({spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} open)
                    </Pill>
                  ) : sq.myApplicationStatus === 'pending' ? (
                    <Pill tone="hot" className="w-full justify-center py-2">
                      <Clock className="w-3.5 h-3.5" /> Application Pending Review
                    </Pill>
                  ) : spotsLeft === 0 ? (
                    <Pill tone="neutral" className="w-full justify-center py-2">Squad Full ({cap}/{cap})</Pill>
                  ) : sq.isOpen ? (
                    <Button size="sm" className="w-full" disabled={busyId === sq._id} onClick={() => handleJoinOrApply(sq)}>
                      <Users className="w-3.5 h-3.5" /> Join Existing Squad ({spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left)
                    </Button>
                  ) : (
                    <Button size="sm" variant="soft" className="w-full" onClick={() => setApplyTarget(sq)}>
                      <Send className="w-3.5 h-3.5" /> Apply to Join ({spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left)
                    </Button>
                  )}
                </div>
              )}
            </Card>
            );
          })}
        </div>
      )}

      {/* Apply to Squad Modal */}
      <Modal
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={`Apply to ${applyTarget?.emblem || '🌿'} ${applyTarget?.name}`}
        subtitle="Drop a quick friendly note so the squad leader knows when you're free to sweep!"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleJoinOrApply(applyTarget, applyMsg);
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            value={applyMsg}
            onChange={(e) => setApplyMsg(e.target.value)}
            placeholder="e.g. Hey! Free most evenings around Lake Trail and happy to bring reusable gloves 🌿"
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setApplyTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={Boolean(busyId)}>Send Application</Button>
          </div>
        </form>
      </Modal>

      {/* Start a Squad Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Start a Cleanup Squad 🌻"
        subtitle="Open to teammates across every branch — build campus impact together."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink mb-1">Squad Name</label>
            <input
              required
              minLength={3}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Fern Guardians"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink mb-1">Friendly Tagline</label>
            <input
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="e.g. Morning walks, clean trails & good vibes across all majors"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">Botanical Emblem</label>
            <div className="flex flex-wrap gap-2">
              {EMBLEMS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, emblem: em }))}
                  className={`w-10 h-10 rounded-xl text-xl border cursor-pointer ${
                    form.emblem === em ? 'bg-eco-soft border-eco scale-105' : 'bg-canvas border-line'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Favorite Zone</label>
              <select
                value={form.homeZone}
                onChange={(e) => setForm((p) => ({ ...p, homeZone: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-xs font-bold"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{z.emoji} {z.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Membership</label>
              <select
                value={form.isOpen ? 'open' : 'apply'}
                onChange={(e) => setForm((p) => ({ ...p, isOpen: e.target.value === 'open' }))}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-xs font-bold"
              >
                <option value="open">Open Instant Join</option>
                <option value="apply">Apply & Approve</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 items-center">
            <span className="text-xs font-bold text-ink">Color:</span>
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm((p) => ({ ...p, accentColor: c }))}
                className={`w-7 h-7 rounded-full cursor-pointer border-2 ${form.accentColor === c ? 'border-ink scale-110' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? 'Creating...' : 'Create Squad'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
