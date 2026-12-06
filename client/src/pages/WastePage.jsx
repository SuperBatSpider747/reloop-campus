import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  Hourglass,
  MapPin,
  Plus,
  QrCode,
  Siren,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { reportsApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useCountdown } from '../hooks/useCountdown';
import { compressImage, formatKb } from '../utils/compressImage';
import BeforeAfterSlider from '../components/BeforeAfterSlider';
import Mascot from '../components/Mascot';
import QrPassModal from '../components/QrPassModal';
import { Button, Card, EmptyState, Modal, Pill, ProgressBar, Skeleton, timeAgo } from '../components/UI';

const KUDOS_PILLS = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'sprout', emoji: '🌿', label: 'Clean AF' },
  { key: 'muscle', emoji: '💪', label: 'Respect' },
  { key: 'crown', emoji: '👑', label: 'Crown' },
];

function SpotThumb({ src, title, zone, className = 'w-full h-full object-cover' }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-eco-soft/60 via-canvas to-hot-soft/50 p-4 text-center">
        <span className="text-3xl">🌿</span>
        <span className="text-xs font-extrabold text-ink line-clamp-1">{title}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{zone}</span>
      </div>
    );
  }
  return <img src={src} alt={title} loading="lazy" decoding="async" onError={() => setBroken(true)} className={className} />;
}

function SosCard({ report, isStudent, isAdmin, onJoin, onLeave, onOpenProof, onOpenQr, onRemove, busy }) {
  const { formatted, expired } = useCountdown(report.expiresAt);
  const full = report.slotsLeft <= 0;

  return (
    <Card className="p-5 bg-gradient-to-br from-urgent-soft/75 via-white to-hot-soft/45 border-urgent/30 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Pill tone="urgent" className="animate-pulse">
              <Siren className="w-3.5 h-3.5" /> SOS BOUNTY
            </Pill>
            <Pill tone="hot">
              <Zap className="w-3.5 h-3.5" /> 2x CP
            </Pill>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ink text-white text-xs font-extrabold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-hot" />
            {expired ? 'EXPIRED' : formatted}
          </span>
        </div>

        <div className="mt-3.5 flex gap-3.5 items-start">
          <div className="w-24 h-24 rounded-2xl overflow-hidden border border-line shrink-0 bg-canvas">
            <SpotThumb src={report.photo} title={report.title} zone={report.zone} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold text-ink leading-snug">{report.title}</h3>
            <p className="text-xs text-muted mt-1 line-clamp-2">{report.description || report.landmark}</p>
            <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-ink">
              <MapPin className="w-3.5 h-3.5 text-urgent" /> {report.zone}
              {report.landmark && <span className="text-muted font-normal">· {report.landmark}</span>}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-urgent" />
              {report.squadCount}/{report.maxSquadSize} locked in
            </span>
            <span className="text-muted text-[11px]">
              {full ? 'Squad full' : `${report.slotsLeft} clutch slot${report.slotsLeft === 1 ? '' : 's'} left`}
            </span>
          </div>
          <ProgressBar value={report.squadCount} max={report.maxSquadSize} tone="urgent" height="h-2.5" />
        </div>
      </div>

      {isStudent && (
        <div className="mt-4 pt-3.5 border-t border-urgent/15 space-y-2">
          {report.isInSquad ? (
            <>
              <p className="text-[11px] font-bold text-eco-dark">
                ✅ Joined! Next: tap <strong>Upload After-Proof</strong> so staff can co-sign your CP &amp; Combo.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="soft" onClick={() => onOpenQr(report)} disabled={busy}>
                  <QrCode className="w-4 h-4" /> QR Pass
                </Button>
                <Button size="sm" onClick={() => onOpenProof(report)} disabled={busy} className="flex-1">
                  <Camera className="w-4 h-4" /> Upload After-Proof
                </Button>
                <Button size="sm" variant="outline" onClick={() => onLeave(report._id)} disabled={busy}>
                  Bail
                </Button>
              </div>
            </>
          ) : (
            <Button
              size="sm"
              variant="urgent"
              disabled={busy || full || expired}
              onClick={() => onJoin(report._id)}
              className="w-full"
            >
              <Zap className="w-4 h-4" /> {full ? 'Squad Full' : 'Lock In Now (2x CP)'}
            </Button>
          )}
        </div>
      )}
      {isAdmin && (
        <div className="mt-4 pt-3.5 border-t border-urgent/15">
          <Button size="sm" variant="urgent" disabled={busy} onClick={() => onRemove(report)} className="w-full">
            <Trash2 className="w-4 h-4" /> Remove SOS Spot (Admin)
          </Button>
        </div>
      )}
    </Card>
  );
}

export default function WastePage() {
  const { user, meta, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const isStudent = user.role === 'student';
  const isAdmin = user.role === 'admin';

  const [tab, setTab] = useState('open'); // default directly to Active Spots so workflow is immediate
  const [sosList, setSosList] = useState([]);
  const [openList, setOpenList] = useState([]);
  const [myPendingProofs, setMyPendingProofs] = useState([]);
  const [glowUps, setGlowUps] = useState([]);
  const [zoneFilter, setZoneFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const initialTabSet = useRef(false);

  // Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ title: '', description: '', zone: 'north-gate', landmark: '', priority: 'Medium' });
  const [reportFile, setReportFile] = useState(null);
  const [reportPreview, setReportPreview] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Proof Modal
  const [proofTarget, setProofTarget] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [proofNote, setProofNote] = useState('');
  const [qrTarget, setQrTarget] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const reqs = [
        reportsApi.activeSos(),
        reportsApi.list({ status: 'open', zone: zoneFilter || undefined, limit: 30 }),
        reportsApi.list({ status: 'in_progress', zone: zoneFilter || undefined, limit: 30 }),
        reportsApi.glowUps({ zone: zoneFilter || undefined, limit: 20 }),
        isStudent ? reportsApi.list({ status: 'pending_verification', mine: true, limit: 15 }) : Promise.resolve({ data: [] }),
      ];
      const [sos, open, inProg, glow, minePending] = await Promise.all(reqs);
      const sosItems = sos.data || [];
      setSosList(sosItems);
      const combined = [...(inProg.data || []), ...(open.data || [])].filter((r) => !r.sosLive);
      setOpenList(combined);
      setGlowUps(glow.data || []);
      setMyPendingProofs(minePending.data || []);
      if (!initialTabSet.current) {
        initialTabSet.current = true;
        if (sosItems.length > 0) setTab('sos');
      }
    } catch (err) {
      toast.error('Failed to load waste feed', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [zoneFilter, isStudent, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function onSelectFile(rawFile, setFile, setPreview) {
    if (!rawFile) return;
    if (!rawFile.type?.startsWith('image/')) {
      toast.error('Invalid file', 'Please pick a JPG, PNG, or WEBP image.');
      return;
    }
    setCompressing(true);
    try {
      const optimized = await compressImage(rawFile);
      setFile(optimized);
      setPreview(URL.createObjectURL(optimized));
    } finally {
      setCompressing(false);
    }
  }

  function updateReportInLists(updated) {
    if (!updated?._id) return;
    setSosList((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
    setOpenList((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
  }

  async function handleCreateReport(e) {
    e.preventDefault();
    if (!reportFile) {
      toast.warn('Photo required 📸', 'Waste spots cannot be submitted without a real photo.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('photo', reportFile);
      Object.entries(reportForm).forEach(([k, v]) => v && fd.append(k, v));
      const res = await reportsApi.create(fd);
      if (res.data.status === 'awaiting_approval') {
        toast.celebrate(
          'Spot Sent for Admin Approval 📋',
          'Once Campus Admin approves this spot in Approvals Hub, it goes live for cleanups.',
        );
      } else {
        toast.celebrate('Waste Spot Logged! 🌱', 'Volunteers can now form a squad to clear it.');
      }
      setReportOpen(false);
      setReportForm({ title: '', description: '', zone: 'north-gate', landmark: '', priority: 'Medium' });
      setReportFile(null);
      setReportPreview(null);
      loadAll();
    } catch (err) {
      toast.error('Report failed', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(id) {
    setBusyId(id);
    try {
      const res = await reportsApi.join(id);
      updateReportInLists(res.data);
      toast.celebrate(
        'Locked in! Next step: Upload After-Photo 📸',
        `QR Code ${res.data?.myCheckInPass?.code || 'ready'} issued — clean up, tap "Upload After-Proof", and get Staff co-sign for CP & Combo!`,
      );
      setQrTarget(res.data);
    } catch (err) {
      toast.error('Could not join squad', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeave(id) {
    setBusyId(id);
    try {
      const res = await reportsApi.leave(id);
      updateReportInLists(res.data);
      toast.info('Left cleanup squad', 'Slot opened up for another volunteer.');
    } catch (err) {
      toast.error('Could not leave', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitProof(e) {
    e.preventDefault();
    if (!proofFile || !proofTarget) {
      toast.warn('After-photo required 📸', 'Cleanups cannot be submitted without an after-cleanup photo.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('proofPhoto', proofFile);
      if (proofNote) fd.append('note', proofNote);
      const res = await reportsApi.submitProof(proofTarget._id, fd);
      // Immediately move spot from active list into awaiting co-sign list
      setSosList((prev) => prev.filter((r) => r._id !== proofTarget._id));
      setOpenList((prev) => prev.filter((r) => r._id !== proofTarget._id));
      setMyPendingProofs((prev) => [res.data, ...prev]);
      toast.celebrate(
        'After-proof submitted! 🌿',
        'Admin / Branch Incharge can now verify it in Approvals Hub → 2. Cleanup Proofs to tick off your Weekly Combo & credit CP!',
      );
      setProofTarget(null);
      setProofFile(null);
      setProofPreview(null);
      setProofNote('');
      refreshUser();
    } catch (err) {
      toast.error('Proof upload failed', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReact(id, type) {
    // Optimistic UI toggle for instant 0ms response
    setGlowUps((prev) =>
      prev.map((r) => {
        if (r._id !== id) return r;
        const had = (r.myReactions || []).includes(type);
        const myReactions = had ? r.myReactions.filter((x) => x !== type) : [...(r.myReactions || []), type];
        const reactionCounts = {
          ...(r.reactionCounts || {}),
          [type]: Math.max(0, (r.reactionCounts?.[type] ?? 0) + (had ? -1 : 1)),
        };
        return { ...r, myReactions, reactionCounts };
      }),
    );
    try {
      const res = await reportsApi.react(id, type);
      setGlowUps((prev) =>
        prev.map((r) => (r._id === id ? { ...r, reactionCounts: res.data.reactionCounts, myReactions: res.data.myReactions } : r)),
      );
    } catch (err) {
      toast.error('Kudos failed', apiError(err));
      loadAll();
    }
  }

  async function handleAdminRemoveSpot(report) {
    setBusyId(report._id);
    try {
      await reportsApi.moderate(report._id, { action: 'remove' });
      setSosList((prev) => prev.filter((r) => r._id !== report._id));
      setOpenList((prev) => prev.filter((r) => r._id !== report._id));
      setGlowUps((prev) => prev.filter((r) => r._id !== report._id));
      toast.info('Cleanup spot removed', `"${report.title}" was permanently removed by Admin.`);
    } catch (err) {
      toast.error('Remove failed', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  const zones = meta?.zones || [];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <Card className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-white via-white to-eco-soft/45">
        <div className="flex items-center gap-3.5">
          <Mascot mood={sosList.length > 0 ? 'urgent' : 'happy'} size={56} float className="shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Pill tone="urgent">{sosList.length} Active SOS</Pill>
              <Pill tone="eco">🌿 {openList.length} Open Spots</Pill>
              <Pill tone="lime">✨ {glowUps.length} Glow-Ups</Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1.5">🌱 {t('wasteTitle')}</h1>
            <p className="text-xs text-muted mt-0.5">
              Quick flow: <strong>1. Join a spot</strong> → <strong>2. Upload after-photo</strong> → <strong>3. Staff verifies</strong> → CP + Weekly Combo ✅
            </p>
          </div>
        </div>
        <Button size="lg" onClick={() => setReportOpen(true)} className="w-full md:w-auto shrink-0">
          <Plus className="w-4 h-4" /> {t('spotWaste')}
        </Button>
      </Card>

      {/* Pending Proofs Status Strip for Student */}
      {isStudent && myPendingProofs.length > 0 && (
        <Card className="p-4 border-eco/35 bg-eco-soft/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-eco text-white flex items-center justify-center shrink-0">
              <Hourglass className="w-4 h-4" />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-ink">
                ⏳ {myPendingProofs.length} cleanup proof{myPendingProofs.length === 1 ? '' : 's'} awaiting Staff/Admin co-sign
              </p>
              <p className="text-[11px] text-muted">
                Submitted: <strong>{myPendingProofs.map((p) => p.title).join(', ')}</strong> — once approved in Approvals Hub → 2. Cleanup Proofs, your CP &amp; Weekly Combo unlock automatically!
              </p>
            </div>
          </div>
          <Pill tone="eco" className="shrink-0">Step 3/3 Pending</Pill>
        </Card>
      )}

      {/* Tabs + Zone Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
          {[
            { id: 'open', label: `Active Spots (${openList.length})`, icon: Flame },
            { id: 'sos', label: `SOS Bounties (${sosList.length})`, icon: Siren },
            { id: 'glowups', label: `Glow-Ups (${glowUps.length})`, icon: Sparkles },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-line bg-white text-xs font-semibold text-ink cursor-pointer"
        >
          <option value="">All Campus Zones</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.emoji} {z.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          {/* OPEN REPORTS TAB */}
          {tab === 'open' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {openList.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    mood="happy"
                    title="Campus looks spotless in this zone 🌿"
                    body="No active open spots right now — report a new waste spot with a photo to start a cleanup!"
                    action={<Button onClick={() => setReportOpen(true)}>+ Spot Waste</Button>}
                  />
                </div>
              ) : (
                openList.map((r) => (
                  <Card
                    key={r._id}
                    hover
                    className={`group overflow-hidden flex flex-col justify-between ${r.isInSquad ? 'ring-2 ring-eco/50' : ''}`}
                  >
                    <div>
                      <div className="relative h-44 bg-canvas overflow-hidden">
                        <SpotThumb src={r.photo} title={r.title} zone={r.zone} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        <div className="absolute top-3 left-3 flex gap-1.5">
                          <Pill tone={r.priority === 'Medium' ? 'hot' : 'eco'}>{r.priority}</Pill>
                          <Pill tone="ink">{r.zone}</Pill>
                        </div>
                        {r.isInSquad && (
                          <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-eco text-white text-[10px] font-extrabold shadow-sm">
                            ✓ Joined · Ready for Proof
                          </span>
                        )}
                      </div>
                      <div className="p-4">
                        <h3 className="text-sm font-extrabold text-ink">{r.title}</h3>
                        <p className="text-xs text-muted mt-1 line-clamp-2">{r.description || r.landmark || 'Needs a quick squad sweep.'}</p>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-muted">
                          <span className="font-semibold text-ink">
                            <Users className="w-3.5 h-3.5 inline mr-1 text-eco" />
                            {r.squadCount}/{r.maxSquadSize} volunteers
                          </span>
                          <span>{timeAgo(r.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    {(isStudent || isAdmin) && (
                      <div className="px-4 pb-4 space-y-2">
                        {isStudent && (
                          r.isInSquad ? (
                            <>
                              <p className="text-[11px] font-semibold text-eco-dark bg-eco-soft/60 px-2.5 py-1.5 rounded-xl">
                                📸 Step 2: Upload after-photo → Staff verifies → Combo ✅
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="soft" onClick={() => setQrTarget(r)}>
                                  <QrCode className="w-3.5 h-3.5" /> QR
                                </Button>
                                <Button size="sm" onClick={() => setProofTarget(r)} className="flex-1">
                                  <Camera className="w-3.5 h-3.5" /> Upload Proof
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => handleLeave(r._id)}>Bail</Button>
                              </div>
                            </>
                          ) : (
                            <Button size="sm" variant="soft" onClick={() => handleJoin(r._id)} disabled={busyId === r._id} className="w-full">
                              Join Cleanup Squad (+QR Pass)
                            </Button>
                          )
                        )}
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="urgent"
                            disabled={busyId === r._id}
                            onClick={() => handleAdminRemoveSpot(r)}
                            className="w-full"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove Spot (Admin)
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {/* SOS BOUNTIES TAB */}
          {tab === 'sos' && (
            <div className="space-y-4">
              {sosList.length === 0 ? (
                <EmptyState
                  mood="happy"
                  title="Zero active SOS hazards right now 🌿"
                  body="Campus perimeter is calm. Spot an Urgent Hazard (with photo) to request a 60-min 2x CP bounty."
                  action={<Button onClick={() => setReportOpen(true)}>Report a Spot</Button>}
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {sosList.map((r) => (
                    <SosCard
                      key={r._id}
                      report={r}
                      isStudent={isStudent}
                      isAdmin={isAdmin}
                      onJoin={handleJoin}
                      onLeave={handleLeave}
                      onOpenProof={setProofTarget}
                      onOpenQr={setQrTarget}
                      onRemove={handleAdminRemoveSpot}
                      busy={busyId === r._id}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* BEFORE/AFTER GLOW-UP FEED TAB */}
          {tab === 'glowups' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {glowUps.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState mood="idle" title="No glow-ups in this zone yet 🌱" body="Be the first squad to transform this sector!" />
                </div>
              ) : (
                glowUps.map((r) => (
                  <Card key={r._id} className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Pill tone="eco"><CheckCircle2 className="w-3 h-3" /> Verified</Pill>
                          <Pill tone="neutral">{r.zone}</Pill>
                          {r.resolvedByBranch && <Pill tone="lime">{r.resolvedByBranch} Turf +1</Pill>}
                          {r.completedBeforeExpiry && <Pill tone="hot">⚡ 2x SOS Clutch</Pill>}
                        </div>
                        <h3 className="text-base font-extrabold text-ink mt-2">{r.title}</h3>
                        <p className="text-xs text-muted">
                          Cleared by <strong className="text-ink">{r.squadName || 'Campus Squad'}</strong> ({r.squadCount} volunteers) ·{' '}
                          <span className="text-eco font-bold">+{r.cpAwardedTotal} CP total</span> · {timeAgo(r.verifiedAt)}
                        </p>
                      </div>
                      {isAdmin && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === r._id}
                          onClick={() => handleAdminRemoveSpot(r)}
                          title="Remove this cleanup permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-urgent" />
                        </Button>
                      )}
                    </div>

                    <BeforeAfterSlider beforeSrc={r.photo} afterSrc={r.proofPhoto} />

                    <div className="pt-2 border-t border-line flex items-center gap-2 flex-wrap">
                      {KUDOS_PILLS.map((k) => {
                        const active = (r.myReactions || []).includes(k.key);
                        const count = r.reactionCounts?.[k.key] ?? 0;
                        return (
                          <button
                            key={k.key}
                            type="button"
                            onClick={() => handleReact(r._id, k.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer active:scale-95 ${
                              active
                                ? 'bg-eco text-white border-eco shadow-xs'
                                : 'bg-canvas text-ink border-line hover:border-eco/40'
                            }`}
                          >
                            <span>{k.emoji}</span>
                            <span>{k.label}</span>
                            <span className="tabular-nums opacity-85">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Report Waste Modal — Photo Strictly Required */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Spot Campus Waste 📸"
        subtitle="A real photo is mandatory — reports go to Admin Approvals Hub before going live."
      >
        <form onSubmit={handleCreateReport} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-ink">Waste Spot Photo *</span>
              <Pill tone={reportFile ? 'eco' : 'hot'} className="!text-[10px] !py-0.5">
                {compressing ? 'Optimizing...' : reportFile ? `✓ Ready · ${formatKb(reportFile.size)}` : 'Required 📸'}
              </Pill>
            </div>
            <label
              className={`block border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                reportFile ? 'border-eco/60 bg-eco-soft/20' : 'border-hot/50 hover:border-eco bg-canvas/60'
              }`}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => onSelectFile(e.target.files?.[0], setReportFile, setReportPreview)}
              />
              {reportPreview ? (
                <img src={reportPreview} alt="Preview" className="w-full h-44 object-cover rounded-xl" />
              ) : (
                <div className="py-5 flex flex-col items-center gap-1.5 text-muted">
                  <Upload className="w-6 h-6 text-eco" />
                  <span className="text-xs font-bold text-ink">Tap to attach waste photo (Required)</span>
                  <span className="text-[11px]">Auto-compressed for fast upload · JPG, PNG, WEBP</span>
                </div>
              )}
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink mb-1">Headline *</label>
            <input
              required
              minLength={4}
              value={reportForm.title}
              onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Overflowing plastic cups behind Canteen"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Perimeter Zone</label>
              <select
                value={reportForm.zone}
                onChange={(e) => setReportForm((p) => ({ ...p, zone: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-sm font-semibold"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.emoji} {z.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Landmark (optional)</label>
              <input
                value={reportForm.landmark}
                onChange={(e) => setReportForm((p) => ({ ...p, landmark: e.target.value }))}
                placeholder="Near East bench"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink mb-1.5">Priority</label>
            <div className="grid grid-cols-3 gap-2">
              {['Low', 'Medium', 'Urgent Hazard'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setReportForm((prev) => ({ ...prev, priority: p }))}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    reportForm.priority === p
                      ? p === 'Urgent Hazard'
                        ? 'bg-urgent text-white border-urgent'
                        : 'bg-eco text-white border-eco'
                      : 'bg-canvas text-ink border-line'
                  }`}
                >
                  {p === 'Urgent Hazard' ? '🚨 Urgent SOS' : p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink mb-1">Details</label>
            <textarea
              rows={2}
              value={reportForm.description}
              onChange={(e) => setReportForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Any gloves/bags needed? Mention here."
              className="w-full px-3.5 py-2 rounded-xl border border-line bg-canvas text-sm"
            />
          </div>

          {!reportFile && (
            <p className="text-[11px] font-semibold text-hot text-right">
              📸 Attach a photo above to unlock submission
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              disabled={submitting || compressing || !reportFile}
              variant={reportForm.priority === 'Urgent Hazard' ? 'urgent' : 'primary'}
            >
              {submitting ? 'Uploading...' : reportForm.priority === 'Urgent Hazard' ? 'Submit SOS Spot' : 'Post Waste Spot'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submit After Proof Modal — Photo Strictly Required */}
      <Modal
        open={Boolean(proofTarget)}
        onClose={() => { setProofTarget(null); setProofFile(null); setProofPreview(null); }}
        title="Upload After-Cleanup Proof ✨"
        subtitle={proofTarget?.title}
      >
        <form onSubmit={handleSubmitProof} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-ink">After-Cleanup Photo *</span>
              <Pill tone={proofFile ? 'eco' : 'hot'} className="!text-[10px] !py-0.5">
                {compressing ? 'Optimizing...' : proofFile ? `✓ Ready · ${formatKb(proofFile.size)}` : 'Required 📸'}
              </Pill>
            </div>
            <label
              className={`block border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                proofFile ? 'border-eco/60 bg-eco-soft/25' : 'border-hot/50 bg-eco-soft/15 hover:border-eco'
              }`}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => onSelectFile(e.target.files?.[0], setProofFile, setProofPreview)}
              />
              {proofPreview ? (
                <img src={proofPreview} alt="After preview" className="w-full h-44 object-cover rounded-xl" />
              ) : (
                <div className="py-5 flex flex-col items-center gap-1.5 text-eco-dark">
                  <Camera className="w-6 h-6" />
                  <span className="text-xs font-bold">Snap the spotless after-photo (Required)</span>
                  <span className="text-[11px] text-muted">Auto-compressed · Staff verifies before/after side-by-side</span>
                </div>
              )}
            </label>
          </div>

          <input
            value={proofNote}
            onChange={(e) => setProofNote(e.target.value)}
            placeholder="Quick note (e.g. 3 bags sorted into dry/wet bins)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />

          {!proofFile && (
            <p className="text-[11px] font-semibold text-hot text-right">
              📸 Upload an after-cleanup photo to submit for verification
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setProofTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting || compressing || !proofFile}>
              {submitting ? 'Submitting...' : 'Submit for Staff Co-Sign'}
            </Button>
          </div>
        </form>
      </Modal>

      <QrPassModal open={Boolean(qrTarget)} onClose={() => setQrTarget(null)} report={qrTarget} user={user} />
    </div>
  );
}
