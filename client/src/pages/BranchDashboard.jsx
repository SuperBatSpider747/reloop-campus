import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Flag,
  Gift,
  MapPin,
  QrCode,
  ShieldCheck,
  Siren,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { branchApi, charityApi, leaderboardApi, reportsApi } from '../api/endpoints';
import { apiError } from '../api/client';
import BeforeAfterSlider from '../components/BeforeAfterSlider';
import ThoughtNote from '../components/ThoughtNote';
import { AvatarSticker, Button, Card, EmptyState, Modal, Pill, Skeleton, timeAgo } from '../components/UI';

export default function BranchDashboard() {
  const { user, meta } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();

  const isAdmin = user.role === 'admin';
  const [selectedBranch, setSelectedBranch] = useState(user.branch || 'CSE');
  const [data, setData] = useState(null);
  const [rankInfo, setRankInfo] = useState(null);
  const [openBranchReports, setOpenBranchReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [flagTarget, setFlagTarget] = useState(null);
  const [flagReason, setFlagReason] = useState('');
  const [qrCodes, setQrCodes] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = isAdmin ? { branch: selectedBranch } : {};
      const [dash, lb, openReps] = await Promise.all([
        branchApi.dashboard(params),
        leaderboardApi.branches({ period: 'semester' }),
        reportsApi.list({ branch: selectedBranch, status: 'open', limit: 20 }),
      ]);
      setData(dash.data);
      const totalRow = lb.data.byTotalImpact.find((b) => b.code === selectedBranch);
      const perCapRow = lb.data.byPerCapita.find((b) => b.code === selectedBranch);
      setRankInfo({ totalRank: totalRow?.rank, perCapRank: perCapRow?.rank, perCapScore: perCapRow?.perCapitaActiveScore ?? 0, totalImpact: totalRow?.totalImpact ?? 0 });
      setOpenBranchReports(openReps.data || []);
    } catch (err) {
      toast.error('Failed to load branch console', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, selectedBranch, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleQrCheckIn(e, reportId) {
    e.preventDefault();
    const code = (qrCodes[reportId] || '').trim();
    if (!code) return;
    setBusyId(`qr-${reportId}`);
    try {
      await reportsApi.checkIn(reportId, code);
      toast.celebrate('Volunteer QR Check-In verified! 🎫', 'Physical on-site attendance is now stamped on this report.');
      setQrCodes((p) => ({ ...p, [reportId]: '' }));
      await load();
    } catch (err) {
      toast.error('QR check-in failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function verifyCleanup(reportId, approve) {
    setBusyId(reportId);
    try {
      await reportsApi.verify(reportId, {
        approve,
        note: approve ? 'Verified by Branch Incharge' : 'Please upload a clearer after-cleanup photo.',
      });
      toast[approve ? 'celebrate' : 'warn'](
        approve ? 'Cleanup co-signed & CP credited!' : 'Proof sent back for a redo',
        approve ? 'Volunteers & reporter notified.' : 'Squad can re-upload proof.',
      );
      await load();
    } catch (err) {
      toast.error('Verification failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function submitFlag(e) {
    e.preventDefault();
    if (!flagTarget) return;
    setBusyId(flagTarget._id);
    try {
      await reportsApi.flag(flagTarget._id, { reason: flagReason });
      toast.warn('Report flagged', 'Moved to the Admin moderation queue.');
      setFlagTarget(null);
      setFlagReason('');
      await load();
    } catch (err) {
      toast.error('Could not flag report', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function verifyCharity(dropId, approve) {
    setBusyId(dropId);
    try {
      const res = await charityApi.verify(dropId, {
        approve,
        note: approve ? 'Verified at campus desk' : 'Items did not meet quality checklist',
      });
      if (res.data?.milestone?.triggered) {
        toast.celebrate('CAMPUS MILESTONE HIT!', '24h Campus Double-Points event just went LIVE!');
      } else {
        toast[approve ? 'celebrate' : 'warn'](
          approve ? 'Charity drop verified!' : 'Charity drop rejected',
          approve ? 'CP credited & Campus Milestone Meter bumped.' : 'Donor notified.',
        );
      }
      await load();
    } catch (err) {
      toast.error('Charity action failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function escalateToSos(reportId) {
    setBusyId(reportId);
    try {
      await reportsApi.triggerSos(reportId);
      toast.celebrate('Branch SOS triggered!', '60-min 2x CP countdown is live — branch students pinged.');
      setSosModalOpen(false);
      await load();
    } catch (err) {
      toast.error('Could not trigger SOS', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-32" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const pendingTotal = (data.queue.pendingCleanups?.length || 0) + (data.queue.pendingCharity?.length || 0);
  const ownedZones = (data.turf || []).filter((z) => z.ours);
  const maxTrend = Math.max(1, ...(data.weeklyTrend || []).map((w) => w.cp));
  const activeBranchSos = (data.queue.liveSos || [])[0] || null;
  const activeSosMins = activeBranchSos?.expiresAt
    ? Math.max(1, Math.ceil((new Date(activeBranchSos.expiresAt) - Date.now()) / 60000))
    : 0;

  return (
    <div className="space-y-5">
      <ThoughtNote id="branch-fairness" emoji="⚖️" title="Formula-locked fairness">
        Incharges cannot enter custom CP amounts — approving strictly triggers the server’s campus formula and logs your co-sign in the Admin’s immutable HMAC audit ledger. Ask volunteers for their <strong>RLP-XXXXXX</strong> QR Pass to confirm on-site presence!
      </ThoughtNote>

      {/* Branch Summary Header */}
      <Card className="p-4 sm:p-6 bg-gradient-to-r from-white via-white to-hot-soft/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl text-white font-extrabold text-sm sm:text-base flex items-center justify-center shadow-sm shrink-0"
              style={{ backgroundColor: data.branch?.color || '#16A34A' }}
            >
              {data.branch?.code}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-extrabold text-ink">{data.branch?.name} {t('branchConsole')}</h1>
                {isAdmin && (
                  <select
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="px-2.5 py-1 rounded-xl border border-line bg-white text-xs font-bold cursor-pointer"
                  >
                    {(meta?.branches || []).map((b) => (
                      <option key={b.code} value={b.code}>{b.code} — {b.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <p className="text-xs text-muted mt-0.5">{t('branchSub')}</p>
            </div>
          </div>

          <Button
            variant="urgent"
            disabled={Boolean(activeBranchSos)}
            onClick={() => setSosModalOpen(true)}
            className="w-full md:w-auto"
            title={activeBranchSos ? `SOS already active (${activeSosMins}m left)` : t('triggerSos')}
          >
            <Siren className="w-4 h-4" />
            {activeBranchSos ? `SOS Active (${activeSosMins}m left)` : t('triggerSos')}
          </Button>
        </div>

        {/* Metrics Row */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-canvas border border-line p-3">
            <p className="text-[11px] font-semibold text-muted flex items-center gap-1"><Trophy className="w-3 h-3 text-eco" /> Branch Rank</p>
            <p className="text-xl font-extrabold text-ink tabular-nums mt-0.5">#{rankInfo?.totalRank ?? '—'}</p>
            <p className="text-[10px] text-muted">#{rankInfo?.perCapRank ?? '—'} per-capita</p>
          </div>
          <div className="rounded-2xl bg-canvas border border-line p-3">
            <p className="text-[11px] font-semibold text-muted">Per-Capita Score</p>
            <p className="text-xl font-extrabold text-eco tabular-nums mt-0.5">{rankInfo?.perCapScore ?? 0}</p>
            <p className="text-[10px] text-muted">{rankInfo?.totalImpact ?? 0} total CP</p>
          </div>
          <div className="rounded-2xl bg-canvas border border-line p-3">
            <p className="text-[11px] font-semibold text-muted flex items-center gap-1"><Users className="w-3 h-3" /> Active (30d)</p>
            <p className="text-xl font-extrabold text-ink tabular-nums mt-0.5">{data.stats.participationPct}%</p>
            <p className="text-[10px] text-muted">{data.stats.activeMembers30d}/{data.stats.members} students</p>
          </div>
          <div className="rounded-2xl bg-canvas border border-line p-3">
            <p className="text-[11px] font-semibold text-muted flex items-center gap-1"><MapPin className="w-3 h-3 text-hot" /> Turf Held</p>
            <p className="text-xl font-extrabold text-ink tabular-nums mt-0.5">{ownedZones.length}/8</p>
            <p className="text-[10px] text-muted truncate">{ownedZones.map((z) => z.name).join(', ') || 'None yet'}</p>
          </div>
          <div className="rounded-2xl bg-hot-soft/60 border border-hot/25 p-3">
            <p className="text-[11px] font-semibold text-hot">Pending Queue</p>
            <p className="text-xl font-extrabold text-ink tabular-nums mt-0.5">{pendingTotal}</p>
            <p className="text-[10px] text-muted">{data.queue.liveSos?.length ?? 0} live SOS</p>
          </div>
        </div>
      </Card>

      {/* Main Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cleanup Proof Verification Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-eco" /> Cleanup Verification Queue ({data.queue.pendingCleanups.length})
            </h2>
          </div>

          {data.queue.pendingCleanups.length === 0 ? (
            <EmptyState
              mood="happy"
              title="Cleanup queue is spotless!"
              body="No pending before/after proofs waiting for your co-sign right now."
            />
          ) : (
            data.queue.pendingCleanups.map((rep) => (
              <Card key={rep._id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Pill tone={rep.priority === 'Urgent Hazard' ? 'urgent' : 'eco'}>{rep.priority}</Pill>
                      <Pill tone="neutral">{rep.zone}</Pill>
                      {rep.completedBeforeExpiry && <Pill tone="hot">SOS 2x Clutch!</Pill>}
                    </div>
                    <h3 className="text-base font-extrabold text-ink mt-2">{rep.title}</h3>
                    <p className="text-xs text-muted mt-0.5">
                      Squad: <strong className="text-ink">{rep.squadName || 'Volunteers'}</strong> ({rep.squad.length} members) · Submitted {timeAgo(rep.proofSubmittedAt)}
                    </p>
                  </div>
                </div>

                <BeforeAfterSlider beforeSrc={rep.photo} afterSrc={rep.proofPhoto} />

                {/* Full Participant Roster */}
                <div className="rounded-xl bg-canvas border border-line p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-eco" />
                      Participants ({rep.squad?.length || 0}) — Receiving CP Credit
                    </span>
                    {rep.reporter?.name && (
                      <span className="text-[11px] text-muted">
                        Spotted by <strong className="text-ink">{rep.reporter.name}</strong>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(rep.squad || []).map((m, idx) => {
                      const u = m.user || {};
                      return (
                        <div
                          key={u._id || idx}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-card border border-line text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-extrabold text-ink truncate">{u.name || `Volunteer #${idx + 1}`}</span>
                              {u.branch && <Pill tone="neutral" className="!text-[10px] !py-0.5">{u.branch}</Pill>}
                              {m.isLeader && <Pill tone="lime" className="!text-[10px] !py-0.5">★ Leader</Pill>}
                            </div>
                            {u.email && <p className="text-[10px] text-muted truncate mt-0.5">{u.email}</p>}
                          </div>
                          <Pill tone={m.checkedInAt ? 'eco' : 'neutral'} className="!text-[10px] shrink-0">
                            {m.checkedInAt ? '✓ QR Verified' : 'Joined'}
                          </Pill>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {rep.proofNote && (
                  <p className="text-xs bg-canvas border border-line rounded-xl px-3 py-2 text-ink">
                    <span className="font-bold">Squad note:</span> {rep.proofNote}
                  </p>
                )}

                {/* QR Attendance Check-In Verifier + Anti-Bias Badge */}
                <div className="p-3 rounded-2xl bg-eco-soft/35 border border-eco/20 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                    <span className="font-extrabold text-eco-dark inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Formula-Locked CP · Audited Co-Sign
                    </span>
                    <Pill tone="eco" className="!text-[10px]">
                      <QrCode className="w-3 h-3" /> {rep.squad.filter((m) => m.checkedInAt).length}/{rep.squad.length} QR Verified On-Site
                    </Pill>
                  </div>
                  <form onSubmit={(e) => handleQrCheckIn(e, rep._id)} className="flex gap-2">
                    <input
                      value={qrCodes[rep._id] || ''}
                      onChange={(e) => setQrCodes((p) => ({ ...p, [rep._id]: e.target.value }))}
                      placeholder="Scan or enter volunteer QR code (e.g. RLP-A3V9C5)"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-line bg-white text-xs font-mono uppercase"
                    />
                    <Button size="sm" variant="soft" type="submit" disabled={busyId === `qr-${rep._id}`}>
                      Verify QR
                    </Button>
                  </form>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    disabled={busyId === rep._id}
                    onClick={() => verifyCleanup(rep._id, true)}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Credit CP
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busyId === rep._id}
                    onClick={() => verifyCleanup(rep._id, false)}
                  >
                    <XCircle className="w-4 h-4" /> Reject Proof
                  </Button>
                  <Button
                    variant="ghost"
                    className="ml-auto text-urgent hover:bg-urgent-soft"
                    onClick={() => setFlagTarget(rep)}
                  >
                    <Flag className="w-3.5 h-3.5" /> Flag Fake/Dup
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Right Column: Charity Desk Queue + Branch Analytics */}
        <div className="lg:col-span-5 space-y-5">
          {/* Charity Drop Verification */}
          <Card className="p-5">
            <h2 className="text-base font-extrabold text-ink flex items-center gap-2 mb-3">
              <Gift className="w-4 h-4 text-hot" /> Charity Desk Queue ({data.queue.pendingCharity.length})
            </h2>
            {data.queue.pendingCharity.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center bg-canvas rounded-xl border border-dashed border-line">
                No charity drops awaiting verification.
              </p>
            ) : (
              <div className="space-y-3">
                {data.queue.pendingCharity.map((drop) => (
                  <div key={drop._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{drop.donor?.name}</p>
                        <p className="text-[11px] text-muted">{drop.dropDesk} · {timeAgo(drop.createdAt)}</p>
                      </div>
                      <Pill tone={drop.category === 'food' ? 'hot' : 'purple'}>
                        {drop.category} · {drop.kitCount} kit(s)
                      </Pill>
                    </div>
                    <ul className="text-xs text-ink space-y-1">
                      {drop.items.map((item, i) => (
                        <li key={i} className="flex justify-between">
                          <span>{item.name}</span>
                          <span className="font-bold tabular-nums">×{item.qty}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busyId === drop._id} onClick={() => verifyCharity(drop._id, true)} className="flex-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Credit CP
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === drop._id} onClick={() => verifyCharity(drop._id, false)}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Branch Weekly Activity & Top Members */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-eco" /> Branch Weekly CP
                </h3>
                <p className="text-[11px] text-muted">Total verified CP earned by {data.branch?.code} students per week</p>
              </div>
              <Pill tone="eco" className="!text-[10px]">Last 8 wks</Pill>
            </div>
            {data.weeklyTrend?.length > 0 ? (
              <div className="flex items-end justify-center gap-4 h-28 pt-2 px-2 rounded-2xl bg-canvas border border-line">
                {data.weeklyTrend.map((w) => {
                  const wkNum = w.week?.split('-W')[1] || w.week;
                  return (
                    <div key={w.week} className="flex flex-col items-center gap-1 min-w-[52px]">
                      <span className="text-[10px] font-extrabold text-eco tabular-nums">{w.cp} CP</span>
                      <div
                        title={`Week ${wkNum}: ${w.cp} CP (${w.actions} actions)`}
                        className="w-9 rounded-t-xl bg-gradient-to-t from-eco to-lime transition-all shadow-xs"
                        style={{ height: `${Math.max(16, Math.round((w.cp / maxTrend) * 64))}px` }}
                      />
                      <span className="text-[10px] font-bold text-muted tabular-nums">Week {wkNum}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted text-center py-4 bg-canvas rounded-xl border border-line">
                No weekly CP logged yet — verify a cleanup to kickstart the chart!
              </p>
            )}
            <div className="pt-2 border-t border-line space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Top 30d Contributors</p>
              {(data.topMembers || []).map((m, i) => (
                <div key={m.userId} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 font-extrabold text-muted tabular-nums">#{i + 1}</span>
                    <AvatarSticker name={m.name} color={data.branch?.color} size="sm" />
                    <div className="min-w-0">
                      <p className="font-bold text-ink truncate">{m.name}</p>
                      <p className="text-[10px] text-muted">{m.auraTitle}</p>
                    </div>
                  </div>
                  <span className="font-extrabold text-eco tabular-nums">{m.score} CP</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Trigger Branch SOS Modal */}
      <Modal
        open={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        title="Trigger Branch SOS Call 🚨"
        subtitle={`Escalate an open ${selectedBranch} waste report into a 60-min 2x CP SOS bounty.`}
      >
        {openBranchReports.length === 0 ? (
          <p className="text-sm text-muted py-4">
            No open non-SOS reports in {selectedBranch} right now. You can also submit a new Urgent Hazard report directly from the <strong>SOS & Cleanups</strong> tab.
          </p>
        ) : (
          <div className="space-y-3">
            {openBranchReports.map((r) => (
              <div key={r._id} className="p-3.5 rounded-2xl border border-line bg-canvas flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink truncate">{r.title}</p>
                  <p className="text-xs text-muted">{r.zone} · {r.priority}</p>
                </div>
                <Button size="sm" variant="urgent" disabled={busyId === r._id} onClick={() => escalateToSos(r._id)}>
                  <Siren className="w-3.5 h-3.5" /> Go SOS
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Flag Modal */}
      <Modal
        open={Boolean(flagTarget)}
        onClose={() => setFlagTarget(null)}
        title="Flag Report as Duplicate / Fake"
        subtitle={flagTarget?.title}
      >
        <form onSubmit={submitFlag} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">Reason for flagging</label>
            <textarea
              required
              minLength={4}
              rows={3}
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              placeholder="e.g. Duplicate photo of yesterday's canteen bin cleanup"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm focus:outline-none focus:border-urgent"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFlagTarget(null)}>Cancel</Button>
            <Button type="submit" variant="urgent" disabled={Boolean(busyId)}>
              <AlertTriangle className="w-4 h-4" /> Submit Flag
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
