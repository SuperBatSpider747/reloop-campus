import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  Plus,
  QrCode,
  Siren,
  Sparkles,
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
import BeforeAfterSlider from '../components/BeforeAfterSlider';
import Mascot from '../components/Mascot';
import QrPassModal from '../components/QrPassModal';
import ThoughtNote from '../components/ThoughtNote';
import { Button, Card, EmptyState, Modal, Pill, ProgressBar, Skeleton, timeAgo } from '../components/UI';

const KUDOS_PILLS = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'sprout', emoji: '✨', label: 'Clean AF' },
  { key: 'muscle', emoji: '💪', label: 'Respect' },
  { key: 'crown', emoji: '👑', label: 'Crown' },
];

function SosCard({ report, isStudent, onJoin, onLeave, onOpenProof, onOpenQr, busy }) {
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
              <Zap className="w-3.5 h-3.5" /> 2x CP + First Responder
            </Pill>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ink text-white text-xs font-extrabold tabular-nums">
            <Clock className="w-3.5 h-3.5 text-hot" />
            {expired ? 'EXPIRED' : formatted}
          </span>
        </div>

        <div className="mt-3.5 flex gap-3.5 items-start">
          <img
            src={report.photo}
            alt={report.title}
            loading="lazy"
            decoding="async"
            className="w-24 h-24 rounded-2xl object-cover border border-line shrink-0 bg-canvas"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-extrabold text-ink leading-snug">{report.title}</h3>
            <p className="text-xs text-muted mt-1 line-clamp-2">{report.description || report.landmark}</p>
            <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-ink">
              <MapPin className="w-3.5 h-3.5 text-urgent" /> {report.zone}
              {report.landmark && <span className="text-muted font-normal">· {report.landmark}</span>}
            </div>
          </div>
        </div>

        {/* Squad slot counter */}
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
        <div className="mt-4 pt-3.5 border-t border-urgent/15 flex flex-wrap items-center gap-2">
          {report.isInSquad ? (
            <>
              <Button size="sm" variant="soft" onClick={() => onOpenQr(report)} disabled={busy}>
                <QrCode className="w-4 h-4" /> My QR Pass
              </Button>
              <Button size="sm" onClick={() => onOpenProof(report)} disabled={busy} className="flex-1">
                <Camera className="w-4 h-4" /> After Proof
              </Button>
              <Button size="sm" variant="outline" onClick={() => onLeave(report._id)} disabled={busy}>
                Bail
              </Button>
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
    </Card>
  );
}

export default function WastePage() {
  const { user, meta, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const isStudent = user.role === 'student';

  const [tab, setTab] = useState('sos'); // sos | open | glowups
  const [sosList, setSosList] = useState([]);
  const [openList, setOpenList] = useState([]);
  const [glowUps, setGlowUps] = useState([]);
  const [zoneFilter, setZoneFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({ title: '', description: '', zone: 'north-gate', landmark: '', priority: 'Medium' });
  const [reportFile, setReportFile] = useState(null);
  const [reportPreview, setReportPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Proof Modal
  const [proofTarget, setProofTarget] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [proofNote, setProofNote] = useState('');
  const [qrTarget, setQrTarget] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [sos, open, inProg, glow] = await Promise.all([
        reportsApi.activeSos(),
        reportsApi.list({ status: 'open', zone: zoneFilter || undefined, limit: 30 }),
        reportsApi.list({ status: 'in_progress', zone: zoneFilter || undefined, limit: 30 }),
        reportsApi.glowUps({ zone: zoneFilter || undefined, limit: 20 }),
      ]);
      setSosList(sos.data || []);
      const combined = [...(inProg.data || []), ...(open.data || [])].filter((r) => !r.sosLive);
      setOpenList(combined);
      setGlowUps(glow.data || []);
    } catch (err) {
      toast.error('Failed to load waste feed', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [zoneFilter, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function onSelectFile(file, setFile, setPreview) {
    if (!file) return;
    setFile(file);
    setPreview(URL.createObjectURL(file));
  }

  async function handleCreateReport(e) {
    e.preventDefault();
    if (!reportFile) return toast.warn('Snap a photo first', 'Upload a photo of the campus waste spot.');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('photo', reportFile);
      Object.entries(reportForm).forEach(([k, v]) => v && fd.append(k, v));
      const res = await reportsApi.create(fd);
      toast.celebrate(
        res.data.isSos ? 'SOS Bounty Deployed! 🚨' : 'Waste Spot Logged! 📸',
        res.data.isSos ? '60-min 2x CP timer is live across campus.' : 'Volunteers can now form a squad to clear it.',
      );
      setReportOpen(false);
      setReportForm({ title: '', description: '', zone: 'north-gate', landmark: '', priority: 'Medium' });
      setReportFile(null);
      setReportPreview(null);
      await loadAll();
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
      toast.celebrate(
        'Locked in! Event QR Pass issued 🎫',
        `Your Check-In Code is ${res.data?.myCheckInPass?.code || 'ready'} — show it on-site to verify attendance.`,
      );
      setQrTarget(res.data);
      await loadAll();
    } catch (err) {
      toast.error('Could not join squad', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleLeave(id) {
    setBusyId(id);
    try {
      await reportsApi.leave(id);
      toast.info('Left cleanup squad', 'Slot opened up for another volunteer.');
      await loadAll();
    } catch (err) {
      toast.error('Could not leave', apiError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitProof(e) {
    e.preventDefault();
    if (!proofFile || !proofTarget) return toast.warn('Add your after-photo first 📸');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('proofPhoto', proofFile);
      if (proofNote) fd.append('note', proofNote);
      await reportsApi.submitProof(proofTarget._id, fd);
      toast.celebrate('After-proof submitted! ✨', 'Branch Incharge pinged to co-sign & drop your CP.');
      setProofTarget(null);
      setProofFile(null);
      setProofPreview(null);
      setProofNote('');
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      toast.error('Proof upload failed', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReact(id, type) {
    try {
      const res = await reportsApi.react(id, type);
      setGlowUps((prev) =>
        prev.map((r) => (r._id === id ? { ...r, reactionCounts: res.data.reactionCounts, myReactions: res.data.myReactions } : r)),
      );
    } catch (err) {
      toast.error('Kudos failed', apiError(err));
    }
  }

  const zones = meta?.zones || [];

  return (
    <div className="space-y-5">
      <ThoughtNote id="waste-tip" emoji="🎫" title="How fair verification works">
        Lock into any cleanup to get your signed <strong>Event Check-In QR Pass</strong>. Show it on-site so organizers verify you attended, team up with 2+ friends for <strong>+15% Squad Synergy</strong>, and upload the after-photo!
      </ThoughtNote>

      {/* Header Banner */}
      <Card className="p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-3.5 bg-gradient-to-r from-white via-white to-eco-soft/45">
        <div className="flex items-center gap-3.5">
          <Mascot mood={sosList.length > 0 ? 'urgent' : 'happy'} size={54} float className="shrink-0 sm:w-[62px] sm:h-[62px]" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Pill tone="urgent">{sosList.length} Active SOS</Pill>
              <Pill tone="eco">{glowUps.length} Glow-Ups</Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1">{t('wasteTitle')}</h1>
            <p className="text-xs text-muted mt-0.5">{t('wasteSub')}</p>
          </div>
        </div>
        <Button size="lg" onClick={() => setReportOpen(true)} className="w-full md:w-auto">
          <Plus className="w-4 h-4" /> {t('spotWaste')}
        </Button>
      </Card>

      {/* Tabs + Zone Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
          {[
            { id: 'sos', label: `SOS (${sosList.length})`, icon: Siren },
            { id: 'open', label: `Active Spots (${openList.length})`, icon: Flame },
            { id: 'glowups', label: `Glow-Ups (${glowUps.length})`, icon: Sparkles },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          {/* SOS BOUNTIES TAB */}
          {tab === 'sos' && (
            <div className="space-y-4">
              {sosList.length === 0 ? (
                <EmptyState
                  mood="happy"
                  title="Zero active hazards right now!"
                  body="Campus perimeter is calm. Spot an Urgent Hazard to open a 60-min 2x CP bounty."
                  action={<Button onClick={() => setReportOpen(true)}>Report a Spot</Button>}
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {sosList.map((r) => (
                    <SosCard
                      key={r._id}
                      report={r}
                      isStudent={isStudent}
                      onJoin={handleJoin}
                      onLeave={handleLeave}
                      onOpenProof={setProofTarget}
                      onOpenQr={setQrTarget}
                      busy={busyId === r._id}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* OPEN REPORTS TAB */}
          {tab === 'open' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {openList.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState mood="idle" title="No open spots in this zone" body="Everything's either cleared or in SOS mode." />
                </div>
              ) : (
                openList.map((r) => (
                  <Card key={r._id} hover className="group overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="relative h-44 bg-canvas overflow-hidden">
                        <img src={r.photo} alt={r.title} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                        <div className="absolute top-3 left-3 flex gap-1.5">
                          <Pill tone={r.priority === 'Medium' ? 'hot' : 'eco'}>{r.priority}</Pill>
                          <Pill tone="ink">{r.zone}</Pill>
                        </div>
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

                    {isStudent && (
                      <div className="px-4 pb-4 flex flex-wrap gap-2">
                        {r.isInSquad ? (
                          <>
                            <Button size="sm" variant="soft" onClick={() => setQrTarget(r)}>
                              <QrCode className="w-3.5 h-3.5" /> QR Pass
                            </Button>
                            <Button size="sm" onClick={() => setProofTarget(r)} className="flex-1">
                              <Camera className="w-3.5 h-3.5" /> Proof
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleLeave(r._id)}>Bail</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="soft" onClick={() => handleJoin(r._id)} disabled={busyId === r._id} className="w-full">
                            Join Cleanup Squad (+QR Pass)
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {/* BEFORE/AFTER GLOW-UP FEED TAB */}
          {tab === 'glowups' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {glowUps.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState mood="idle" title="No glow-ups in this zone yet" body="Be the first squad to transform this sector!" />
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
                    </div>

                    <BeforeAfterSlider beforeSrc={r.photo} afterSrc={r.proofPhoto} />

                    {/* Gen-Z Kudos Pills */}
                    <div className="pt-2 border-t border-line flex items-center gap-2 flex-wrap">
                      {KUDOS_PILLS.map((k) => {
                        const active = (r.myReactions || []).includes(k.key);
                        const count = r.reactionCounts?.[k.key] ?? 0;
                        return (
                          <button
                            key={k.key}
                            type="button"
                            onClick={() => handleReact(r._id, k.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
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

      {/* Report Waste Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Spot Campus Waste 📸"
        subtitle="Urgent Hazard opens a 60-min 2x CP SOS bounty automatically."
      >
        <form onSubmit={handleCreateReport} className="space-y-4">
          <label className="block border-2 border-dashed border-line hover:border-eco/50 rounded-2xl p-4 text-center cursor-pointer bg-canvas/60 transition-colors">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onSelectFile(e.target.files?.[0], setReportFile, setReportPreview)}
            />
            {reportPreview ? (
              <img src={reportPreview} alt="Preview" className="w-full h-44 object-cover rounded-xl" />
            ) : (
              <div className="py-6 flex flex-col items-center gap-1.5 text-muted">
                <Upload className="w-6 h-6 text-eco" />
                <span className="text-xs font-bold text-ink">Tap to upload waste photo</span>
                <span className="text-[11px]">JPG, PNG, or WEBP (max 5MB)</span>
              </div>
            )}
          </label>

          <div>
            <label className="block text-xs font-bold text-ink mb-1">Headline</label>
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
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-canvas text-sm"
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
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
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

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting} variant={reportForm.priority === 'Urgent Hazard' ? 'urgent' : 'primary'}>
              {submitting ? 'Uploading...' : reportForm.priority === 'Urgent Hazard' ? 'Launch 60m SOS Bounty' : 'Post Waste Spot'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submit After Proof Modal */}
      <Modal
        open={Boolean(proofTarget)}
        onClose={() => { setProofTarget(null); setProofFile(null); setProofPreview(null); }}
        title="Upload After-Cleanup Proof ✨"
        subtitle={proofTarget?.title}
      >
        <form onSubmit={handleSubmitProof} className="space-y-4">
          <label className="block border-2 border-dashed border-eco/40 rounded-2xl p-4 text-center cursor-pointer bg-eco-soft/25">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onSelectFile(e.target.files?.[0], setProofFile, setProofPreview)}
            />
            {proofPreview ? (
              <img src={proofPreview} alt="After preview" className="w-full h-44 object-cover rounded-xl" />
            ) : (
              <div className="py-6 flex flex-col items-center gap-1.5 text-eco-dark">
                <Camera className="w-6 h-6" />
                <span className="text-xs font-bold">Snap the spotless after-photo</span>
              </div>
            )}
          </label>
          <input
            value={proofNote}
            onChange={(e) => setProofNote(e.target.value)}
            placeholder="Quick note (e.g. 3 bags sorted into dry/wet bins)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setProofTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit for Co-Sign'}
            </Button>
          </div>
        </form>
      </Modal>
      {/* Event QR Check-In Pass Modal */}
      <QrPassModal open={Boolean(qrTarget)} onClose={() => setQrTarget(null)} report={qrTarget} user={user} />
    </div>
  );
}
