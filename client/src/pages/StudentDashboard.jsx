import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Circle,
  Flame,
  Fuel,
  Gift,
  Recycle,
  ShoppingBag,
  Sparkles,
  Zap,
  Clock,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { acpApi, charityApi, pointsApi, reportsApi, storeApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import { Button, Card, Modal, Pill, ProgressBar, Skeleton, timeAgo } from '../components/UI';

const TX_LABELS = {
  SIGNUP_BONUS: { label: 'Welcome Bonus', tone: 'lime' },
  REPORT_REWARD: { label: 'Waste Spot', tone: 'eco' },
  CLEANUP_REWARD: { label: 'Cleanup Squad', tone: 'eco' },
  CHARITY_REWARD: { label: 'Charity Drop', tone: 'purple' },
  COMBO_BONUS: { label: 'Circular Combo', tone: 'lime' },
  STREAK_BONUS: { label: 'Streak Bonus', tone: 'hot' },
  ESCROW_HOLD: { label: 'Escrow Hold', tone: 'neutral' },
  ESCROW_RELEASE: { label: 'Store Sale', tone: 'sky' },
  ESCROW_REFUND: { label: 'Escrow Refund', tone: 'neutral' },
  ACP_CONVERSION: { label: 'ACP Burn', tone: 'ink' },
  ADMIN_ADJUSTMENT: { label: 'Adjustment', tone: 'neutral' },
};

export default function StudentDashboard() {
  const { user, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [gauge, setGauge] = useState(null);
  const [combo, setCombo] = useState(null);
  const [summary, setSummary] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [txFilter, setTxFilter] = useState('');
  const [pulse, setPulse] = useState({ sosCount: 0, drop: null, milestone: null });

  const [convertOpen, setConvertOpen] = useState(false);
  const [acpAmount, setAcpAmount] = useState(1);
  const [converting, setConverting] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [g, c, s, sos, drop, ms] = await Promise.all([
        acpApi.gauge(),
        pointsApi.combo(),
        pointsApi.summary(),
        reportsApi.activeSos(),
        storeApi.dropOfDay(),
        charityApi.milestone(),
      ]);
      setGauge(g.data);
      setCombo(c.data);
      setSummary(s.data);
      setPulse({ sosCount: sos.data?.length || 0, drop: drop.data, milestone: ms.data });
      if (g.data?.maxConvertible >= 1) setAcpAmount(1);
    } catch (err) {
      toast.error('Could not load dashboard', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadLedger = useCallback(async () => {
    try {
      const l = await pointsApi.ledger({ limit: 15, ...(txFilter ? { type: txFilter } : {}) });
      setLedger(l.data || []);
    } catch (err) {
      toast.error('Could not load ledger', apiError(err));
    }
  }, [txFilter, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  async function handleConvert(e) {
    e.preventDefault();
    setConverting(true);
    try {
      const res = await acpApi.convert(acpAmount);
      setGauge(res.data.gauge);
      toast.celebrate(
        `Converted ${res.data.converted.cp} CP → +${res.data.converted.acp} ACP!`,
        'Activity Points locked into your semester transcript.',
      );
      setConvertOpen(false);
      await Promise.all([refreshUser(), loadAll(), loadLedger()]);
    } catch (err) {
      toast.error('Conversion blocked', apiError(err));
    } finally {
      setConverting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Skeleton className="lg:col-span-7 h-56" />
        <Skeleton className="lg:col-span-5 h-56" />
        <Skeleton className="lg:col-span-5 h-64" />
        <Skeleton className="lg:col-span-7 h-64" />
      </div>
    );
  }

  const firstName = user.name.split(' ')[0];
  const bloomedCount = (user.badges || []).length;

  return (
    <div className="space-y-5">
      {/* Row 1: Hero Greeting + Live ACP Fuel Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Greeting Bento */}
        <Card className="lg:col-span-7 p-5 sm:p-6 bg-gradient-to-br from-white via-white to-eco-soft/45 border-eco/25 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <Pill tone="eco">
                  <Award className="w-3.5 h-3.5" /> 🌿 {user.auraTitle}
                </Pill>
                <Pill tone="hot">
                  <Flame className="w-3.5 h-3.5" /> {user.streak?.current ?? 0}d streak
                </Pill>
                {summary?.activeBoosts?.map((b) => (
                  <Pill key={b.key} tone="lime">
                    <Zap className="w-3.5 h-3.5" /> {b.label} ({b.factor}x)
                  </Pill>
                ))}
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                {t('studentGreeting', { name: firstName })} 🌱
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-1">
                {t('studentSub', { cp: summary?.thisWeek?.earned ?? 0, actions: summary?.thisWeek?.actions ?? 0 })}
              </p>
            </div>
            <Mascot mood={combo?.completed ? 'celebrate' : 'happy'} size={62} float className="shrink-0 sm:w-[76px] sm:h-[76px]" />
          </div>

          {/* High-Contrast KPI Strip (Pops clearly during supervisor demos) */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: t('walletCp'), value: user.cpBalance.toLocaleString(), sub: `${gauge?.eligibleCp ?? 0} ACP-eligible`, accent: 'border-t-2 border-t-eco' },
              { label: t('acpEarned'), value: `${user.acpEarned}`, sub: `${gauge?.usedThisSemester ?? 0}/${gauge?.semesterCap ?? 20} sem`, accent: 'border-t-2 border-t-lime' },
              { label: t('cleanups'), value: user.stats?.cleanups ?? 0, sub: `${user.stats?.sosResponses ?? 0} SOS`, accent: 'border-t-2 border-t-hot' },
              { label: t('charityDrops'), value: user.stats?.charityDrops ?? 0, sub: `${user.stats?.sales ?? 0} sales`, accent: 'border-t-2 border-t-purple-500' },
            ].map((k) => (
              <div key={k.label} className={`rounded-2xl bg-card border border-line ${k.accent} p-3.5 shadow-xs`}>
                <p className="text-[11px] font-bold text-muted">{k.label}</p>
                <p className="text-2xl font-extrabold text-ink tabular-nums mt-0.5">{k.value}</p>
                <p className="text-[10px] text-muted mt-0.5 truncate">{k.sub}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* Live ACP Fuel Gauge Card */}
        <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-eco-soft text-eco flex items-center justify-center">
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-ink">{t('acpGaugeTitle')}</h2>
                  <p className="text-[11px] text-muted">{gauge?.semester} · {gauge?.cpPerAcp} CP = 1 ACP</p>
                </div>
              </div>
              <Pill tone="eco">{gauge?.currentTier?.name || 'Seedling'}</Pill>
            </div>

            {/* Fuel Tank Visual */}
            <div className="mt-5 p-4 rounded-2xl bg-canvas border border-line">
              <div className="flex items-end justify-between gap-2 mb-2">
                <div>
                  <p className="text-[11px] font-semibold text-muted">{t('acpEligibleFuel')}</p>
                  <p className="text-2xl font-extrabold text-ink tabular-nums">
                    {gauge?.eligibleCp ?? 0} <span className="text-sm font-semibold text-muted">/ {gauge?.cpPerAcp ?? 100} CP</span>
                  </p>
                </div>
                <span className="text-sm font-extrabold text-eco tabular-nums">{gauge?.fuelPct ?? 0}%</span>
              </div>
              <ProgressBar value={gauge?.eligibleCp ?? 0} max={gauge?.cpPerAcp ?? 100} height="h-3.5" />
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted">
                <span>
                  {gauge?.cpToNextAcp === 0 ? t('readyToConvert') : t('moreCpForAcp', { cp: gauge?.cpToNextAcp })}
                </span>
                {gauge?.nextTier && (
                  <span>
                    Next: <strong className="text-ink">{gauge.nextTier.name}</strong> ({gauge.nextTier.acp} ACP)
                  </span>
                )}
              </div>
            </div>

            {/* Semester Cap Bar */}
            <div className="mt-3.5 flex items-center justify-between text-xs">
              <span className="text-muted font-medium">{t('semesterCap')}</span>
              <span className="font-bold text-ink tabular-nums">
                {gauge?.usedThisSemester ?? 0} / {gauge?.semesterCap ?? 20} ACP
              </span>
            </div>
            <ProgressBar value={gauge?.usedThisSemester ?? 0} max={gauge?.semesterCap ?? 20} tone="ink" height="h-2" className="mt-1.5" />

            {gauge?.blockers?.length > 0 && (
              <p className="mt-3 text-xs text-hot font-medium flex items-start gap-1.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                {gauge.blockers[0]}
              </p>
            )}
          </div>

          <Button
            onClick={() => setConvertOpen(true)}
            disabled={!gauge?.canConvert}
            size="lg"
            className="w-full mt-5"
          >
            <Zap className="w-4 h-4" />
            {gauge?.canConvert ? t('convertBtn', { max: gauge.maxConvertible }) : t('stackMoreCp')}
          </Button>
        </Card>
      </div>

      {/* Row 2: Circular Combo Tracker + Live Campus Pulse Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Circular Combo Tracker */}
        <Card className="lg:col-span-5 p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-eco" /> {t('weeklyComboTitle')}
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {t('weeklyComboSub', { week: combo?.weekKey, pct: combo?.bonusPct ?? 25 })}
              </p>
            </div>
            <Pill tone={combo?.completed ? 'lime' : 'neutral'}>
              {combo?.completed ? 'ACTIVE +25%' : `${combo?.daysLeft ?? 0}d left`}
            </Pill>
          </div>

          <div className="mt-4 space-y-2.5">
            {(combo?.steps || []).map((step) => {
              const linkMap = { cleanup: '/waste', listing: '/store', charity: '/charity' };
              const hintMap = {
                cleanup: 'Join an approved spot → click Proof to upload after-photo → get verified',
                listing: 'Post any dorm item on the Recycle Store',
                charity: 'Log clothes/food drop → verified at eco desk',
              };
              return (
                <Link
                  key={step.key}
                  to={linkMap[step.key] || '/'}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all ${
                    step.done
                      ? 'bg-eco-soft/50 border-eco/30 text-eco-dark'
                      : 'bg-canvas/70 border-line hover:border-eco/40 text-ink'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {step.done ? (
                      <CheckCircle2 className="w-5 h-5 text-eco shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-5 h-5 text-muted shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span className={`text-sm font-semibold block ${step.done ? 'line-through opacity-80' : ''}`}>
                        {step.label}
                      </span>
                      {!step.done && hintMap[step.key] && (
                        <span className="text-[11px] text-muted block mt-0.5">{hintMap[step.key]}</span>
                      )}
                    </div>
                  </div>
                  {!step.done && <ArrowRight className="w-4 h-4 text-muted shrink-0" />}
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Live Campus Pulse Bento Tiles */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/waste" className="block">
            <Card hover className="p-5 h-full flex flex-col justify-between bg-gradient-to-b from-urgent-soft/50 to-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-2xl bg-urgent/15 text-urgent flex items-center justify-center">
                    <Recycle className="w-5 h-5" />
                  </span>
                  <Pill tone="urgent">{pulse.sosCount} Live SOS</Pill>
                </div>
                <h3 className="mt-4 text-base font-extrabold text-ink">Nick-of-Time SOS</h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  Lock in within 60 mins for 2x CP & First Responder badge.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-urgent">
                Jump into cleanups <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Card>
          </Link>

          <Link to="/store" className="block">
            <Card hover className="p-5 h-full flex flex-col justify-between bg-gradient-to-b from-lime-soft/55 to-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-2xl bg-eco/15 text-eco flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </span>
                  <Pill tone="lime">Drop Live</Pill>
                </div>
                <h3 className="mt-4 text-base font-extrabold text-ink line-clamp-1">
                  {pulse.drop?.item?.title || 'Recycle Store'}
                </h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  {pulse.drop
                    ? `${pulse.drop.perks.effectivePrice} CP${pulse.drop.perks.discountPct ? ` (${pulse.drop.perks.discountPct}% volunteer perk!)` : ''}`
                    : 'Snag below-avg steals & trade dorm gear safely.'}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-eco-dark">
                Browse steals <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Card>
          </Link>

          <Link to="/charity" className="block">
            <Card hover className="p-5 h-full flex flex-col justify-between bg-gradient-to-b from-hot-soft/50 to-white">
              <div>
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-2xl bg-hot/15 text-hot flex items-center justify-center">
                    <Gift className="w-5 h-5" />
                  </span>
                  <Pill tone="hot" className="tabular-nums">
                    {pulse.milestone?.current ?? 0}/{pulse.milestone?.target ?? 50}
                  </Pill>
                </div>
                <h3 className="mt-4 text-base font-extrabold text-ink">Charity Milestone</h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  {pulse.milestone?.kitsToGo ?? 0} more kits unlocks a 24h Campus Double-Points event!
                </p>
              </div>
              <div className="mt-3">
                <ProgressBar value={pulse.milestone?.current ?? 0} max={pulse.milestone?.target ?? 50} tone="hot" height="h-2" />
                <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-hot">
                  Log a drop <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Card>
          </Link>
        </div>
      </div>

      {/* Row 2.5: Clean Compact Badge Garden Portal (Full gamified garden lives at /badges) */}
      <Link to="/badges" className="block group">
        <Card hover className="p-4 sm:p-5 bg-gradient-to-r from-white via-white to-lime-soft/50 border-eco/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-eco-soft border border-eco/25 flex items-center justify-center text-2xl shrink-0">
              🪴
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-ink">🌿 Blooming Badge Garden &amp; Aura Titles</h2>
                <Pill tone="eco" className="!text-[11px]">{bloomedCount}/7 Bloomed</Pill>
              </div>
              <p className="text-xs text-muted mt-0.5">
                Track Eco Rank XP, live badge progress bars &amp; equip your wearable Aura Title.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-eco text-white text-xs font-bold shrink-0 group-hover:bg-eco-dark transition-colors">
            Open Badge Garden <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Card>
      </Link>

      {/* Row 3: Recent CP Ledger Feed */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-extrabold text-ink">{t('recentLedgerTitle')}</h2>
            <p className="text-xs text-muted">{t('recentLedgerSub')}</p>
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: '', label: t('filterAll') },
              { id: 'CLEANUP_REWARD', label: t('filterCleanups') },
              { id: 'CHARITY_REWARD', label: t('filterCharity') },
              { id: 'ESCROW_HOLD', label: t('filterEscrow') },
              { id: 'ACP_CONVERSION', label: t('filterAcp') },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTxFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  txFilter === f.id ? 'bg-ink text-white border-ink' : 'bg-canvas text-muted border-line hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {ledger.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No ledger transactions match this filter yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {ledger.map((tx) => {
              const metaInfo = TX_LABELS[tx.type] || { label: tx.type, tone: 'neutral' };
              const pos = tx.amount > 0;
              return (
                <div key={tx._id} className="py-3 flex items-start sm:items-center justify-between gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 min-w-0">
                    <Pill tone={metaInfo.tone} className="w-fit">{metaInfo.label}</Pill>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-ink line-clamp-1">{tx.note || metaInfo.label}</p>
                      <p className="text-[11px] text-muted flex items-center gap-1.5">
                        <Clock className="w-3 h-3" /> {timeAgo(tx.createdAt)}
                        {tx.acpEligible && <span className="text-eco font-semibold">· ACP-eligible</span>}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-sm font-extrabold tabular-nums ${pos ? 'text-eco' : 'text-ink'}`}>
                      {pos ? `+${tx.amount}` : tx.amount} CP
                    </p>
                    {tx.balanceAfter !== null && (
                      <p className="text-[10px] text-muted tabular-nums">Bal: {tx.balanceAfter}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Convert CP -> ACP Modal */}
      <Modal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        title="Convert CP → Activity Points (ACP)"
        subtitle={`${gauge?.cpPerAcp ?? 100} eligible CP per 1 ACP · Semester cap ${gauge?.usedThisSemester ?? 0}/${gauge?.semesterCap ?? 20}`}
      >
        <form onSubmit={handleConvert} className="space-y-5">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-eco-soft/50 border border-eco/20">
            <Mascot mood="celebrate" size={54} />
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-ink">Eligible Balance: {gauge?.eligibleCp ?? 0} CP</p>
              <p className="text-muted">Store-sale CP stays spendable in the Recycle Store, never converted.</p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-ink">How many ACP to mint?</label>
              <span className="text-sm font-extrabold text-eco tabular-nums">
                +{acpAmount} ACP ({acpAmount * (gauge?.cpPerAcp ?? 100)} CP)
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-canvas border border-line">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={acpAmount <= 1}
                onClick={() => setAcpAmount((a) => Math.max(1, a - 1))}
              >
                −
              </Button>
              <div className="text-center">
                <p className="text-2xl font-extrabold text-ink tabular-nums">+{acpAmount} ACP</p>
                <p className="text-[11px] text-muted tabular-nums">
                  Uses {acpAmount * (gauge?.cpPerAcp ?? 100)} of {gauge?.eligibleCp ?? 0} eligible CP
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={acpAmount >= Math.max(1, gauge?.maxConvertible ?? 1)}
                onClick={() => setAcpAmount((a) => Math.min(Math.max(1, gauge?.maxConvertible ?? 1), a + 1))}
              >
                +
              </Button>
            </div>

            {(gauge?.maxConvertible ?? 1) > 1 ? (
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <input
                  type="range"
                  min={1}
                  max={gauge.maxConvertible}
                  value={acpAmount}
                  onChange={(e) => setAcpAmount(Number(e.target.value))}
                  className="flex-1 accent-eco cursor-pointer"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="soft"
                  onClick={() => setAcpAmount(gauge.maxConvertible)}
                >
                  Max ({gauge.maxConvertible})
                </Button>
              </div>
            ) : (
              <p className="text-[11px] text-muted mt-2 text-center">
                You have enough eligible CP for <strong>1 ACP</strong> right now ({(gauge?.eligibleCp ?? 0) - (gauge?.cpPerAcp ?? 100)} CP stays in your fuel tank).
              </p>
            )}
          </div>

          <div className="rounded-xl bg-canvas border border-line p-3 text-[11px] text-muted space-y-1">
            <p>• Max {gauge?.rules?.maxPerConversion} ACP per conversion</p>
            <p>• {gauge?.rules?.cooldownHours}h cooldown between conversions</p>
            <p>• Requires at least {gauge?.rules?.minVerifiedActivities} verified cleanups/charity drops</p>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConvertOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={converting}>
              {converting ? 'Converting...' : `Confirm +${acpAmount} ACP`}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
