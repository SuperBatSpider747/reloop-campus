import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Coins,
  Flag,
  Gift,
  Inbox,
  PackageCheck,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { adminApi, charityApi, reportsApi, storeApi, supportApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import AdminMonitoringPanel from '../components/AdminMonitoringPanel';
import BeforeAfterSlider from '../components/BeforeAfterSlider';
import { Button, Card, EmptyState, Modal, Pill, Skeleton, timeAgo } from '../components/UI';

const TAB_GROUPS = [
  {
    group: 'Live Operations',
    tabs: [
      { id: 'monitor', label: 'Monitor & Logins', icon: Activity },
      { id: 'verify', label: 'Approvals Hub', icon: CheckCircle2 },
      { id: 'tickets', label: 'Queries & Reports', icon: Inbox },
      { id: 'charity', label: 'NGO Batches', icon: PackageCheck },
    ],
  },
  {
    group: 'Governance & Audit',
    tabs: [
      { id: 'rules', label: 'Rule Tuner', icon: Settings2 },
      { id: 'moderation', label: 'Moderation & Drops', icon: Flag },
      { id: 'users', label: 'Users & RBAC', icon: Users },
      { id: 'ledger', label: 'Immutable Ledger', icon: ShieldCheck },
    ],
  },
];

export default function AdminDashboard() {
  const { meta, refreshMeta } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();

  const [tab, setTab] = useState('monitor');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [settings, setSettings] = useState(null);
  const [batches, setBatches] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [storeItems, setStoreItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const debouncedUserQuery = useDebouncedValue(userQuery, 220);
  const [ledger, setLedger] = useState([]);
  const [ledgerFilter, setLedgerFilter] = useState({ type: '', branch: '' });
  const [auditResult, setAuditResult] = useState(null);
  const [savingRules, setSavingRules] = useState(false);

  const [newBatch, setNewBatch] = useState({ ngoName: '', ngoContact: '', category: 'mixed' });
  const [adjustModal, setAdjustModal] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ amount: 25, note: '' });
  const [tickets, setTickets] = useState([]);
  const [openTicketCount, setOpenTicketCount] = useState(0);
  const [ticketReplies, setTicketReplies] = useState({});
  const [pendingSpots, setPendingSpots] = useState([]);
  const [pendingCleanups, setPendingCleanups] = useState([]);
  const [pendingCharity, setPendingCharity] = useState([]);
  const [approvalSubTab, setApprovalSubTab] = useState('spots'); // spots | cleanups | charity
  const [qrInputs, setQrInputs] = useState({});
  const [verifyBusyId, setVerifyBusyId] = useState(null);

  const loadCore = useCallback(async () => {
    try {
      const [ov, st, bt, fl, si, tk, ps, pc, pd] = await Promise.all([
        adminApi.overview(),
        adminApi.getSettings(),
        charityApi.batches(),
        adminApi.flaggedReports(),
        storeApi.list({ limit: 20 }),
        supportApi.listAll({ limit: 50 }),
        reportsApi.list({ status: 'awaiting_approval', limit: 30 }),
        reportsApi.list({ status: 'pending_verification', limit: 30 }),
        charityApi.list({ status: 'logged', limit: 30 }),
      ]);
      setOverview(ov.data);
      setSettings(st.data);
      setBatches(bt.data || []);
      setFlagged(fl.data || []);
      setStoreItems(si.data || []);
      setTickets(tk.data || []);
      setOpenTicketCount(tk.meta?.openCount ?? 0);
      setPendingSpots(ps.data || []);
      setPendingCleanups(pc.data || []);
      setPendingCharity(pd.data || []);
    } catch (err) {
      toast.error('Failed to load admin console', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  async function handleApproveSpot(reportId, approve) {
    setVerifyBusyId(reportId);
    try {
      const res = await reportsApi.approveSpot(reportId, {
        approve,
        note: approve ? 'Spot verified & published by Campus Admin' : 'Spot report rejected — please provide a clear photo & campus zone',
      });
      if (approve) {
        toast.celebrate(
          res.data?.sosActivated ? 'Spot Approved & 2× SOS LIVE! 🚨' : 'Waste Spot Approved & Published! 🌿',
          res.data?.sosSkippedReason || 'Now visible to students & branch incharges for cleanup.',
        );
      } else {
        toast.info('Spot report rejected', 'Reporter has been notified.');
      }
      setPendingSpots((prev) => prev.filter((r) => r._id !== reportId));
      adminApi.overview().then((ov) => setOverview(ov.data)).catch(() => {});
    } catch (err) {
      toast.error('Spot approval failed', apiError(err));
    } finally {
      setVerifyBusyId(null);
    }
  }

  async function handleVerifyCleanup(reportId, approve) {
    setVerifyBusyId(reportId);
    try {
      await reportsApi.verify(reportId, {
        approve,
        note: approve ? 'Verified by Campus Admin' : 'Please upload a clearer after-cleanup photo',
      });
      toast.celebrate(
        approve ? 'Cleanup approved & CP credited! 🌿' : 'Proof sent back for a redo',
        approve ? 'Formula CP, Weekly Combo, Turf & HMAC ledger updated.' : 'Squad notified.',
      );
      setPendingCleanups((prev) => prev.filter((r) => r._id !== reportId));
      adminApi.overview().then((ov) => setOverview(ov.data)).catch(() => {});
    } catch (err) {
      toast.error('Verification failed', apiError(err));
    } finally {
      setVerifyBusyId(null);
    }
  }

  async function handleCheckInQr(reportId) {
    const code = (qrInputs[reportId] || '').trim();
    if (!code) return toast.error('Enter the volunteer QR code (e.g. RLP-XXXXXX)');
    setVerifyBusyId(reportId);
    try {
      await reportsApi.checkIn(reportId, code);
      toast.celebrate('Volunteer QR Verified! 🎫', `Attendance confirmed for ${code.toUpperCase()}.`);
      setQrInputs((p) => ({ ...p, [reportId]: '' }));
      await loadCore();
    } catch (err) {
      toast.error('QR check-in failed', apiError(err));
    } finally {
      setVerifyBusyId(null);
    }
  }

  async function handleVerifyCharity(dropId, approve) {
    setVerifyBusyId(dropId);
    try {
      await charityApi.verify(dropId, { approve });
      toast.celebrate(
        approve ? 'Charity drop verified! 🎁' : 'Drop rejected',
        approve ? 'Donor CP credited & Campus Milestone Meter advanced.' : 'Donor notified.',
      );
      setPendingCharity((prev) => prev.filter((d) => d._id !== dropId));
      adminApi.overview().then((ov) => setOverview(ov.data)).catch(() => {});
    } catch (err) {
      toast.error('Charity action failed', apiError(err));
    } finally {
      setVerifyBusyId(null);
    }
  }

  async function handleTicketRespond(ticketId, status) {
    try {
      await supportApi.respond(ticketId, {
        status,
        adminReply: ticketReplies[ticketId] !== undefined ? ticketReplies[ticketId] : undefined,
      });
      toast.celebrate('Official response sent! 📨', 'Sender has been notified.');
      await loadCore();
    } catch (err) {
      toast.error('Could not update ticket', apiError(err));
    }
  }

  const loadUsers = useCallback(async () => {
    try {
      const res = await adminApi.users({ q: debouncedUserQuery || undefined, limit: 40 });
      setUsers(res.data || []);
    } catch (err) {
      toast.error('Could not load users', apiError(err));
    }
  }, [debouncedUserQuery, toast]);

  const loadLedger = useCallback(async () => {
    try {
      const res = await adminApi.ledger({
        limit: 40,
        type: ledgerFilter.type || undefined,
        branch: ledgerFilter.branch || undefined,
      });
      setLedger(res.data || []);
    } catch (err) {
      toast.error('Could not load ledger', apiError(err));
    }
  }, [ledgerFilter, toast]);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'ledger') loadLedger();
  }, [tab, loadUsers, loadLedger]);

  async function toggleDoublePoints() {
    try {
      if (overview?.events?.doublePointsActive) {
        await adminApi.stopDoublePoints();
        toast.info('Campus Double-Points ended');
      } else {
        await adminApi.startDoublePoints({ hours: 24, reason: 'Admin Eco Sprint Weekend' });
        toast.celebrate('24h Campus Double-Points LIVE!', 'All students pinged.');
      }
      await Promise.all([loadCore(), refreshMeta()]);
    } catch (err) {
      toast.error('Event toggle failed', apiError(err));
    }
  }

  async function saveRules(e) {
    e.preventDefault();
    setSavingRules(true);
    try {
      await adminApi.updateSettings({
        cp: {
          globalMultiplier: Number(settings.cp.globalMultiplier),
          sosMultiplier: Number(settings.cp.sosMultiplier),
          comboBonusPct: Number(settings.cp.comboBonusPct),
          reportReward: Number(settings.cp.reportReward),
        },
        sos: {
          windowMinutes: Number(settings.sos.windowMinutes),
          maxResponders: Number(settings.sos.maxResponders),
        },
        acp: {
          cpPerAcp: Number(settings.acp.cpPerAcp),
          semesterCap: Number(settings.acp.semesterCap),
          cooldownHours: Number(settings.acp.cooldownHours),
          maxPerConversion: Number(settings.acp.maxPerConversion),
        },
        charity: {
          milestoneTarget: Number(settings.charity.milestoneTarget),
        },
      });
      toast.celebrate('Economy rules updated!', 'All formulas applied immediately.');
      await Promise.all([loadCore(), refreshMeta()]);
    } catch (err) {
      toast.error('Save failed', apiError(err));
    } finally {
      setSavingRules(false);
    }
  }

  async function handleCreateBatch(e) {
    e.preventDefault();
    try {
      await charityApi.createBatch(newBatch);
      toast.celebrate('NGO batch created!', `Packed verified drops for ${newBatch.ngoName}.`);
      setNewBatch({ ngoName: '', ngoContact: '', category: 'mixed' });
      await loadCore();
    } catch (err) {
      toast.error('Could not create batch', apiError(err));
    }
  }

  async function handleHandover(batchId) {
    try {
      await charityApi.handoverBatch(batchId, 'Handed over & signed at Campus Eco Desk');
      toast.celebrate('Batch handed over to NGO!', 'All donors notified with impact confirmation.');
      await loadCore();
    } catch (err) {
      toast.error('Handover failed', apiError(err));
    }
  }

  async function handleModerate(reportId, action) {
    try {
      await reportsApi.moderate(reportId, { action });
      toast.success(action === 'restore' ? 'Report restored' : 'Report removed');
      await loadCore();
    } catch (err) {
      toast.error('Moderation failed', apiError(err));
    }
  }

  async function handleFeatureDrop(itemId) {
    try {
      await storeApi.feature(itemId, { hours: 24, volunteerDiscountPct: 15 });
      toast.celebrate('Drop of the Day updated!', 'Active volunteers pinged with early-access perk.');
      await loadCore();
    } catch (err) {
      toast.error('Could not feature drop', apiError(err));
    }
  }

  async function handleRemoveStoreItem(item) {
    try {
      await storeApi.remove(item._id);
      toast.info('Listing removed', `"${item.title}" removed from Recycle Store.`);
      await loadCore();
    } catch (err) {
      toast.error('Could not remove listing', apiError(err));
    }
  }

  async function handleRoleChange(u, role, branch) {
    try {
      await adminApi.updateRole(u._id, { role, branch: role === 'admin' ? null : branch || u.branch || 'CSE' });
      toast.success(`Updated ${u.name} → ${role}`);
      await loadUsers();
    } catch (err) {
      toast.error('Role update failed', apiError(err));
    }
  }

  async function handleAdjustSubmit(e) {
    e.preventDefault();
    try {
      await adminApi.adjustPoints({
        userId: adjustModal._id,
        amount: Number(adjustForm.amount),
        note: adjustForm.note,
      });
      toast.success('CP adjustment recorded in immutable ledger');
      setAdjustModal(null);
      setAdjustForm({ amount: 25, note: '' });
      await Promise.all([loadCore(), loadUsers()]);
    } catch (err) {
      toast.error('Adjustment failed', apiError(err));
    }
  }

  async function runAudit() {
    try {
      const [hmac, rec] = await Promise.all([adminApi.verifyLedger(), adminApi.reconcileLedger()]);
      setAuditResult({ hmac: hmac.data, reconcile: rec.data });
      if (hmac.data.ok && rec.data.ok) {
        toast.celebrate('Ledger 100% intact!', `${hmac.data.entries} HMAC signatures verified · 0 balance drift.`);
      } else {
        toast.error('Ledger integrity anomaly detected!');
      }
    } catch (err) {
      toast.error('Audit failed', apiError(err));
    }
  }

  if (loading || !overview || !settings) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-32" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const updatePath = (section, key, val) =>
    setSettings((prev) => ({ ...prev, [section]: { ...prev[section], [key]: val } }));

  return (
    <div className="space-y-5">
      {/* Admin Top Economy Strip */}
      <Card className="p-5 sm:p-6 keep-dark bg-gradient-to-r from-[#111827] via-[#182235] to-[#112A1E] text-white border-[#1F2937]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <Pill tone="lime" className="mb-2">
              <ShieldCheck className="w-3.5 h-3.5" /> Admin Control Room
            </Pill>
            <h1 className="text-2xl font-extrabold tracking-tight">{t('adminTitle')}</h1>
            <p className="text-xs text-gray-300 mt-0.5">{t('adminSub')}</p>
          </div>
          <Button
            variant={overview.events.doublePointsActive ? 'urgent' : 'hot'}
            onClick={toggleDoublePoints}
          >
            <Zap className="w-4 h-4" />
            {overview.events.doublePointsActive ? t('stopDouble') : t('launchDouble')}
          </Button>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Circulating CP', value: overview.economy.circulatingCp.toLocaleString(), sub: `${overview.economy.lifetimeImpactCp.toLocaleString()} lifetime` },
            { label: 'Escrow Held', value: `${overview.economy.escrowHeld} CP`, sub: `${overview.economy.openDeals} active deals` },
            { label: 'Total ACP Issued', value: overview.economy.totalAcpIssued, sub: `${overview.economy.cpBurnedForAcp} CP burned` },
            { label: 'Ledger Entries', value: overview.economy.ledgerEntries, sub: `Charity ${overview.milestone.current}/${overview.milestone.target} kits` },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl bg-white/10 border border-white/10 p-3.5">
              <p className="text-[11px] text-gray-300 font-medium">{k.label}</p>
              <p className="text-xl font-extrabold tabular-nums mt-0.5">{k.value}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{k.sub}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Organized 2-Group Navigation Grid — all 8 tabs fully visible with zero clipping */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        {TAB_GROUPS.map((grp) => (
          <div key={grp.group} className="space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted px-1">{grp.group}</p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {grp.tabs.map(({ id, label, icon: Icon }) => {
                const approvalCount = pendingSpots.length + pendingCleanups.length + pendingCharity.length;
                const badgeCount =
                  id === 'verify'
                    ? approvalCount
                    : id === 'moderation'
                      ? flagged.length
                      : id === 'tickets'
                        ? openTicketCount
                        : 0;
                const badgeTone =
                  id === 'verify' ? 'bg-eco text-white' : id === 'moderation' ? 'bg-urgent text-white' : 'bg-hot text-white';

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      tab === id
                        ? 'bg-ink text-white border-ink shadow-xs'
                        : 'bg-canvas/70 text-ink border-line hover:border-eco/50 hover:bg-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${badgeTone}`}>
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Card>

      {/* TAB 0: LIVE WEBSITE MONITOR & LOGIN TELEMETRY */}
      {tab === 'monitor' && <AdminMonitoringPanel />}

      {/* TAB 0.25: ORGANIZED 3-CATEGORY APPROVALS HUB */}
      {tab === 'verify' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'spots', label: '1. New Spot Reports', count: pendingSpots.length, tone: 'bg-hot text-white' },
                { id: 'cleanups', label: '2. Cleanup Proofs', count: pendingCleanups.length, tone: 'bg-eco text-white' },
                { id: 'charity', label: '3. Charity Drops', count: pendingCharity.length, tone: 'bg-ink text-white' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setApprovalSubTab(st.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    approvalSubTab === st.id
                      ? 'bg-eco text-white border-eco shadow-xs'
                      : 'bg-canvas text-ink border-line hover:border-eco/45'
                  }`}
                >
                  {st.label}
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      approvalSubTab === st.id ? 'bg-white/25 text-white' : st.tone
                    }`}
                  >
                    {st.count}
                  </span>
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" onClick={loadCore}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Queues
            </Button>
          </Card>

          {/* SUB-TAB 1: NEW WASTE SPOT REPORT APPROVALS */}
          {approvalSubTab === 'spots' && (
            <div className="space-y-4">
              {pendingSpots.length === 0 ? (
                <EmptyState
                  mood="happy"
                  title="No new waste spot reports waiting!"
                  body="When a student submits a new waste spot on /waste, it arrives here for Admin verification before becoming visible to students & branch incharges."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingSpots.map((r) => (
                    <Card key={r._id} className="overflow-hidden flex flex-col justify-between">
                      <div>
                        <div className="aspect-[16/10] bg-canvas relative overflow-hidden">
                          <img src={r.photo} alt={r.title} className="w-full h-full object-cover" />
                          <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                            <Pill tone="hot">Awaiting Admin Approval</Pill>
                            <Pill tone={r.priority === 'Urgent Hazard' ? 'urgent' : 'neutral'}>{r.priority}</Pill>
                          </div>
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Pill tone="eco">{r.branch || 'Campus'}</Pill>
                            <Pill tone="neutral">{r.zone}</Pill>
                            <span className="text-[11px] text-muted">· {timeAgo(r.createdAt)}</span>
                          </div>
                          <h4 className="font-extrabold text-ink">{r.title}</h4>
                          {r.description && <p className="text-xs text-muted">{r.description}</p>}
                          <p className="text-xs text-muted">
                            Reported by <strong className="text-ink">{r.reporter?.name || 'Student'}</strong>
                            {r.landmark ? ` · Landmark: ${r.landmark}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="px-4 pb-4 flex flex-wrap gap-2">
                        <Button className="flex-1" disabled={verifyBusyId === r._id} onClick={() => handleApproveSpot(r._id, true)}>
                          <CheckCircle2 className="w-4 h-4" /> Approve &amp; Publish
                        </Button>
                        <Button variant="outline" disabled={verifyBusyId === r._id} onClick={() => handleApproveSpot(r._id, false)}>
                          <XCircle className="w-4 h-4" /> Reject
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: CLEANUP PROOF VERIFICATION QUEUE */}
          {approvalSubTab === 'cleanups' && (
            <div className="space-y-4">
              {pendingCleanups.length === 0 ? (
                <EmptyState
                  mood="happy"
                  title="All campus cleanups are verified!"
                  body="When a squad finishes an approved cleanup and uploads an after-photo, it appears here for Before/After & QR verification."
                />
              ) : (
                pendingCleanups.map((r) => {
                  const checkedCount = (r.squad || []).filter((m) => m.checkedInAt).length;
                  return (
                    <Card key={r._id} className="p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <Pill tone="eco">{r.resolvedByBranch || r.branch || 'Campus'}</Pill>
                            <Pill tone={r.isSos ? 'urgent' : 'neutral'}>{r.priority}</Pill>
                            <Pill tone="neutral">{r.zone}</Pill>
                            {checkedCount > 0 && <Pill tone="lime">🎫 {checkedCount}/{r.squad?.length || 0} QR Verified</Pill>}
                          </div>
                          <h4 className="font-extrabold text-ink">{r.title}</h4>
                          <p className="text-xs text-muted">
                            Squad: <span className="font-semibold text-ink">{r.squadName || 'Solo'}</span> ({r.squad?.length || 0} volunteer{r.squad?.length === 1 ? '' : 's'}) · Submitted {timeAgo(r.proofSubmittedAt)}
                          </p>
                        </div>
                      </div>

                      <BeforeAfterSlider beforeSrc={r.photo} afterSrc={r.proofPhoto} />

                      {/* Full Participant Roster so Admin sees every volunteer receiving CP */}
                      <div className="rounded-xl bg-canvas border border-line p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-ink flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-eco" />
                            Participants ({r.squad?.length || 0}) — Will Receive CP &amp; Combo Credit
                          </span>
                          {r.reporter?.name && (
                            <span className="text-[11px] text-muted">
                              Spotted by <strong className="text-ink">{r.reporter.name}</strong>
                              {r.reporter.branch ? ` (${r.reporter.branch})` : ''}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(r.squad || []).map((m, idx) => {
                            const u = m.user || {};
                            const label = u.name || `Volunteer #${idx + 1}`;
                            return (
                              <div
                                key={u._id || idx}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-card border border-line text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-ink truncate">{label}</span>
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

                      {r.proofNote && (
                        <p className="text-xs text-ink bg-canvas border border-line rounded-xl px-3 py-2">
                          <span className="font-bold">Squad note:</span> {r.proofNote}
                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 bg-eco-soft/35 border border-eco/20 rounded-xl p-2.5">
                        <div className="relative flex-1">
                          <QrCode className="w-3.5 h-3.5 text-eco absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            value={qrInputs[r._id] || ''}
                            onChange={(e) => setQrInputs((p) => ({ ...p, [r._id]: e.target.value }))}
                            placeholder="Optional: Verify volunteer QR pass (RLP-XXXXXX)..."
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-line bg-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-eco/30"
                          />
                        </div>
                        <Button size="sm" variant="secondary" disabled={verifyBusyId === r._id} onClick={() => handleCheckInQr(r._id)}>
                          Verify QR
                        </Button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button disabled={verifyBusyId === r._id} onClick={() => handleVerifyCleanup(r._id, true)}>
                          <CheckCircle2 className="w-4 h-4" /> Approve &amp; Credit CP
                        </Button>
                        <Button variant="outline" disabled={verifyBusyId === r._id} onClick={() => handleVerifyCleanup(r._id, false)}>
                          <XCircle className="w-4 h-4" /> Reject Proof
                        </Button>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {/* SUB-TAB 3: CHARITY DESK VERIFICATION QUEUE */}
          {approvalSubTab === 'charity' && (
            <div className="space-y-4">
              {pendingCharity.length === 0 ? (
                <EmptyState
                  mood="happy"
                  title="Charity desk queue is clear!"
                  body="No pending clothes or sealed-food donations awaiting desk verification across campus."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingCharity.map((d) => (
                    <Card key={d._id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-ink">
                            {d.donor?.name || 'Student'} <span className="text-xs font-semibold text-muted">({d.donorBranch || d.donor?.branch || 'Campus'})</span>
                          </p>
                          <p className="text-xs text-muted">{d.dropDesk} · {timeAgo(d.createdAt)}</p>
                        </div>
                        <Pill tone="hot">{d.category} · {d.kitCount} kit(s)</Pill>
                      </div>
                      <div className="space-y-1">
                        {(d.items || []).map((it, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs bg-canvas rounded-lg px-2.5 py-1.5 border border-line">
                            <span className="font-semibold text-ink">{it.name}</span>
                            <span className="font-bold text-muted">×{it.qty}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" disabled={verifyBusyId === d._id} onClick={() => handleVerifyCharity(d._id, true)}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verify &amp; Credit CP
                        </Button>
                        <Button size="sm" variant="outline" disabled={verifyBusyId === d._id} onClick={() => handleVerifyCharity(d._id, false)}>
                          Reject
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 0.5: OFFICIAL QUERIES, COMPLAINTS & REQUESTS INBOX */}
      {tab === 'tickets' && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
                <Inbox className="w-4 h-4 text-hot" /> Official Queries, Complaints & Requests ({tickets.length})
              </h3>
              <p className="text-xs text-muted">Private official submissions from Students & Branch Incharges.</p>
            </div>
            <Button size="sm" variant="outline" onClick={loadCore}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>

          {tickets.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted">Inbox zero — no official tickets filed yet!</p>
          ) : (
            <div className="space-y-3.5">
              {tickets.map((tk) => (
                <div key={tk._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Pill tone={tk.status === 'resolved' ? 'eco' : tk.status === 'in_review' ? 'sky' : tk.status === 'closed' ? 'neutral' : 'hot'}>
                        {tk.status.replace('_', ' ')}
                      </Pill>
                      <Pill tone="neutral" className="!text-[10px]">{tk.category.replace('_', ' ')}</Pill>
                      {tk.priority === 'urgent' && <Pill tone="urgent" className="!text-[10px]">Urgent</Pill>}
                    </div>
                    <span className="text-[11px] text-muted">
                      {tk.sender?.name} ({tk.senderRole}{tk.senderBranch ? ` · ${tk.senderBranch}` : ''}) · {timeAgo(tk.createdAt)}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-ink">{tk.subject}</h4>
                    <p className="text-xs text-muted mt-1 leading-relaxed whitespace-pre-line">{tk.message}</p>
                    {tk.reference && <p className="text-[11px] font-mono text-eco-dark mt-1">Ref: {tk.reference}</p>}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={ticketReplies[tk._id] ?? tk.adminReply ?? ''}
                      onChange={(e) => setTicketReplies((p) => ({ ...p, [tk._id]: e.target.value }))}
                      placeholder="Write official Admin response..."
                      className="flex-1 px-3 py-2 rounded-xl border border-line bg-white text-xs"
                    />
                    <div className="flex gap-1.5 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => handleTicketRespond(tk._id, 'in_review')}>
                        In Review
                      </Button>
                      <Button size="sm" onClick={() => handleTicketRespond(tk._id, 'resolved')}>
                        <Send className="w-3.5 h-3.5" /> Reply & Resolve
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 1: RULE TUNER */}
      {tab === 'rules' && (
        <Card className="p-6">
          <form onSubmit={saveRules} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-eco">CP Multipliers & Bonuses</h3>
                {[
                  ['Global CP Multiplier', 'cp', 'globalMultiplier', 0.5, 5, 0.1],
                  ['SOS Clutch Multiplier', 'cp', 'sosMultiplier', 1, 5, 0.5],
                  ['Circular Combo Bonus (%)', 'cp', 'comboBonusPct', 0, 100, 5],
                  ['Waste Report Reward (CP)', 'cp', 'reportReward', 0, 100, 5],
                ].map(([lbl, sec, k, min, max, step]) => (
                  <label key={k} className="block">
                    <span className="text-xs font-semibold text-ink">{lbl}</span>
                    <input
                      type="number"
                      step={step}
                      min={min}
                      max={max}
                      value={settings[sec][k]}
                      onChange={(e) => updatePath(sec, k, e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-bold tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-hot">SOS & Charity Rules</h3>
                {[
                  ['SOS Countdown Window (mins)', 'sos', 'windowMinutes', 10, 240, 5],
                  ['SOS Max Responders', 'sos', 'maxResponders', 1, 20, 1],
                  ['Charity Milestone Target (kits)', 'charity', 'milestoneTarget', 5, 500, 5],
                ].map(([lbl, sec, k, min, max, step]) => (
                  <label key={k} className="block">
                    <span className="text-xs font-semibold text-ink">{lbl}</span>
                    <input
                      type="number"
                      step={step}
                      min={min}
                      max={max}
                      value={settings[sec][k]}
                      onChange={(e) => updatePath(sec, k, e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-bold tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">ACP Conversion Caps</h3>
                {[
                  ['CP Required per 1 ACP', 'acp', 'cpPerAcp', 10, 1000, 10],
                  ['Semester ACP Cap', 'acp', 'semesterCap', 1, 100, 1],
                  ['Max ACP per Conversion', 'acp', 'maxPerConversion', 1, 20, 1],
                  ['Cooldown Between Converts (hrs)', 'acp', 'cooldownHours', 0, 168, 1],
                ].map(([lbl, sec, k, min, max, step]) => (
                  <label key={k} className="block">
                    <span className="text-xs font-semibold text-ink">{lbl}</span>
                    <input
                      type="number"
                      step={step}
                      min={min}
                      max={max}
                      value={settings[sec][k]}
                      onChange={(e) => updatePath(sec, k, e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-bold tabular-nums"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-line flex justify-end">
              <Button type="submit" disabled={savingRules}>
                <Sparkles className="w-4 h-4" /> {savingRules ? 'Saving...' : 'Save Economy Rules'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* TAB 2: NGO BATCHES */}
      {tab === 'charity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4 p-5 h-fit">
            <h3 className="text-sm font-extrabold text-ink mb-3">Create NGO Handover Batch</h3>
            <p className="text-xs text-muted mb-4">
              Bundles all verified, unbatched drops into one traceable partner NGO shipment.
            </p>
            <form onSubmit={handleCreateBatch} className="space-y-3">
              <input
                required
                placeholder="Partner NGO name (e.g. Goonj)"
                value={newBatch.ngoName}
                onChange={(e) => setNewBatch({ ...newBatch, ngoName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm"
              />
              <input
                placeholder="NGO Contact (phone / email)"
                value={newBatch.ngoContact}
                onChange={(e) => setNewBatch({ ...newBatch, ngoContact: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm"
              />
              <select
                value={newBatch.category}
                onChange={(e) => setNewBatch({ ...newBatch, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-semibold"
              >
                <option value="mixed">Mixed (Food + Clothes)</option>
                <option value="clothes">Clothes Only</option>
                <option value="food">Food Only</option>
              </select>
              <Button type="submit" className="w-full">
                <PackageCheck className="w-4 h-4" /> Bundle Verified Drops
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-8 space-y-3">
            {batches.map((b) => (
              <Card key={b._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-ink">{b.code}</span>
                    <Pill tone={b.status === 'handed_over' ? 'eco' : 'hot'}>
                      {b.status === 'handed_over' ? 'Handed Over' : 'Ready for Pickup'}
                    </Pill>
                    <Pill tone="neutral">{b.category}</Pill>
                  </div>
                  <h4 className="text-base font-extrabold text-ink mt-1.5">{b.ngoName}</h4>
                  <p className="text-xs text-muted mt-0.5">
                    {b.totals.drops} drops · {b.totals.items} items · <strong>{b.totals.kits} kits</strong>
                    {b.receiptNote ? ` · ${b.receiptNote}` : ''}
                  </p>
                </div>
                {b.status === 'ready' && (
                  <Button size="sm" onClick={() => handleHandover(b._id)}>
                    <CheckCircle2 className="w-4 h-4" /> Mark Handed Over
                  </Button>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MODERATION & DROP OF DAY */}
      {tab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
              <Flag className="w-4 h-4 text-urgent" /> Flagged Reports ({flagged.length})
            </h3>
            {flagged.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">No flagged reports pending moderation.</p>
            ) : (
              flagged.map((r) => (
                <div key={r._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-ink">{r.title}</p>
                    <Pill tone="urgent">{r.zone}</Pill>
                  </div>
                  <p className="text-xs text-muted">
                    Flagged by <strong>{r.flag?.flaggedBy?.name}</strong>: “{r.flag?.reason}”
                  </p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleModerate(r._id, 'restore')}>
                      Restore
                    </Button>
                    <Button size="sm" variant="urgent" onClick={() => handleModerate(r._id, 'remove')}>
                      Remove Permanently
                    </Button>
                  </div>
                </div>
              ))
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
              <Star className="w-4 h-4 text-hot" /> Feature Drop of the Day
            </h3>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {storeItems.map((item) => (
                <div key={item._id} className="p-3 rounded-2xl bg-canvas border border-line flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-bold text-ink truncate">{item.title}</p>
                      {item.isDropOfDay && <Pill tone="lime" className="!text-[10px]">Active Drop</Pill>}
                    </div>
                    <p className="text-[11px] text-muted">{item.cpPrice} CP · {item.category}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant={item.isDropOfDay ? 'soft' : 'outline'}
                      onClick={() => handleFeatureDrop(item._id)}
                    >
                      {item.isDropOfDay ? 'Re-feature' : 'Make Drop'}
                    </Button>
                    <Button
                      size="sm"
                      variant="urgent"
                      onClick={() => handleRemoveStoreItem(item)}
                      title="Remove listing from store"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: USERS & RBAC */}
      {tab === 'users' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search name or email..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-line bg-canvas text-sm"
              />
            </div>
            <Button size="sm" variant="outline" onClick={loadUsers}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>

          {/* Mobile User Cards */}
          <div className="md:hidden space-y-2.5">
            {users.map((u) => (
              <div key={u._id} className={`p-3.5 rounded-2xl bg-canvas border border-line space-y-2.5 ${!u.isActive ? 'opacity-50' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink truncate">{u.name}</p>
                    <p className="text-[11px] text-muted truncate">{u.email}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-xs font-extrabold text-eco">{u.cpBalance} CP</p>
                    <p className="text-[10px] text-muted">{u.acpEarned} ACP</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value, u.branch)}
                    className="px-2.5 py-2 rounded-xl border border-line bg-white text-xs font-bold"
                  >
                    <option value="student">student</option>
                    <option value="incharge">incharge</option>
                    <option value="admin">admin</option>
                  </select>
                  {u.role === 'admin' ? (
                    <span className="px-2.5 py-2 rounded-xl border border-line bg-white/60 text-xs text-muted text-center">Campus</span>
                  ) : (
                    <select
                      value={u.branch || 'CSE'}
                      onChange={(e) => handleRoleChange(u, u.role, e.target.value)}
                      className="px-2.5 py-2 rounded-xl border border-line bg-white text-xs font-bold"
                    >
                      {(meta?.branches || []).map((b) => (
                        <option key={b.code} value={b.code}>{b.code}</option>
                      ))}
                    </select>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={() => setAdjustModal(u)} className="w-full">
                  <Coins className="w-3.5 h-3.5" /> Adjust CP
                </Button>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line text-muted uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Branch</th>
                  <th className="py-2.5 px-3 text-right">CP / ACP</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u._id} className={!u.isActive ? 'opacity-50' : ''}>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-ink">{u.name}</p>
                      <p className="text-[11px] text-muted">{u.email}</p>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value, u.branch)}
                        className="px-2 py-1 rounded-lg border border-line bg-canvas font-semibold"
                      >
                        <option value="student">student</option>
                        <option value="incharge">incharge</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      {u.role === 'admin' ? (
                        <span className="text-muted">Campus</span>
                      ) : (
                        <select
                          value={u.branch || 'CSE'}
                          onChange={(e) => handleRoleChange(u, u.role, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-line bg-canvas font-semibold"
                        >
                          {(meta?.branches || []).map((b) => (
                            <option key={b.code} value={b.code}>{b.code}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <span className="font-bold text-ink">{u.cpBalance} CP</span>
                      <span className="block text-[10px] text-muted">{u.acpEarned} ACP</span>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setAdjustModal(u)}>
                        <Coins className="w-3.5 h-3.5" /> Adjust CP
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 5: IMMUTABLE LEDGER AUDIT */}
      {tab === 'ledger' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <select
                value={ledgerFilter.type}
                onChange={(e) => setLedgerFilter((p) => ({ ...p, type: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs font-semibold"
              >
                <option value="">All Tx Types</option>
                {['SIGNUP_BONUS', 'REPORT_REWARD', 'CLEANUP_REWARD', 'CHARITY_REWARD', 'COMBO_BONUS', 'ESCROW_HOLD', 'ESCROW_RELEASE', 'ESCROW_REFUND', 'ACP_CONVERSION', 'ADMIN_ADJUSTMENT'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select
                value={ledgerFilter.branch}
                onChange={(e) => setLedgerFilter((p) => ({ ...p, branch: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs font-semibold"
              >
                <option value="">All Branches</option>
                {(meta?.branches || []).map((b) => (
                  <option key={b.code} value={b.code}>{b.code}</option>
                ))}
              </select>
            </div>
            <Button onClick={runAudit}>
              <ShieldCheck className="w-4 h-4" /> Verify HMAC Chain & Reconcile
            </Button>
          </div>

          {auditResult && (
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                auditResult.hmac.ok && auditResult.reconcile.ok
                  ? 'bg-eco-soft/60 border-eco/30 text-eco-dark'
                  : 'bg-urgent-soft border-urgent/30 text-urgent'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {auditResult.hmac.ok && auditResult.reconcile.ok ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                <span>
                  HMAC Verified: {auditResult.hmac.entries} entries (seq 1..{auditResult.hmac.lastSeq}) · Gaps: {auditResult.hmac.gaps.length} · Tampered: {auditResult.hmac.tampered.length} · Balance Mismatches: {auditResult.reconcile.mismatches.length}
                </span>
              </div>
            </div>
          )}

          {/* Mobile Ledger Cards */}
          <div className="md:hidden space-y-2.5">
            {ledger.map((tx) => (
              <div key={tx._id} className="p-3.5 rounded-2xl bg-canvas border border-line space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[11px] text-muted tabular-nums">#{tx.seq}</span>
                    <Pill tone="neutral" className="!text-[10px]">{tx.type}</Pill>
                  </div>
                  <span className={`text-sm font-extrabold tabular-nums ${tx.amount > 0 ? 'text-eco' : 'text-ink'}`}>
                    {tx.amount > 0 ? `+${tx.amount}` : tx.amount} CP
                  </span>
                </div>
                <p className="text-xs font-bold text-ink">
                  {tx.user?.name || 'User'} {tx.branch ? `(${tx.branch})` : ''}
                </p>
                {tx.note && <p className="text-xs text-muted">{tx.note}</p>}
                <p className="text-[10px] text-muted">{timeAgo(tx.createdAt)}</p>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line text-muted uppercase text-[10px]">
                <tr>
                  <th className="py-2 pr-2">#Seq</th>
                  <th className="py-2 px-2">User</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2">Note</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  <th className="py-2 pl-2 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ledger.map((tx) => (
                  <tr key={tx._id}>
                    <td className="py-2.5 pr-2 font-mono text-muted tabular-nums">#{tx.seq}</td>
                    <td className="py-2.5 px-2">
                      <span className="font-bold text-ink">{tx.user?.name || 'User'}</span>
                      {tx.branch && <span className="ml-1 text-[10px] text-muted">({tx.branch})</span>}
                    </td>
                    <td className="py-2.5 px-2"><Pill tone="neutral" className="!text-[10px]">{tx.type}</Pill></td>
                    <td className="py-2.5 px-2 text-muted max-w-xs truncate">{tx.note}</td>
                    <td className={`py-2.5 px-2 text-right font-extrabold tabular-nums ${tx.amount > 0 ? 'text-eco' : 'text-ink'}`}>
                      {tx.amount > 0 ? `+${tx.amount}` : tx.amount} CP
                    </td>
                    <td className="py-2.5 pl-2 text-right text-muted whitespace-nowrap">{timeAgo(tx.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Audited CP Adjustment Modal */}
      <Modal
        open={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title={`Adjust CP for ${adjustModal?.name}`}
        subtitle="Creates a signed, immutable ADMIN_ADJUSTMENT ledger entry."
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink mb-1">CP Amount (positive or negative)</label>
            <input
              type="number"
              required
              value={adjustForm.amount}
              onChange={(e) => setAdjustForm((p) => ({ ...p, amount: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink mb-1">Audit Note (5+ chars)</label>
            <input
              type="text"
              required
              minLength={5}
              value={adjustForm.note}
              onChange={(e) => setAdjustForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="e.g. Earth Day hackathon volunteer bonus"
              className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdjustModal(null)}>Cancel</Button>
            <Button type="submit">Post Ledger Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
