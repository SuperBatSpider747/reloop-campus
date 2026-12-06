import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gift,
  HeartHandshake,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
  Shirt,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { charityApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useCountdown } from '../hooks/useCountdown';
import Mascot from '../components/Mascot';
import ThoughtNote from '../components/ThoughtNote';
import { Button, Card, EmptyState, Pill, ProgressBar, Skeleton, timeAgo } from '../components/UI';

const QUALITY_CHECKS = {
  clothes: ['Washed & hygienic', 'Wearable & usable condition', 'Packed in a clean bag'],
  food: ['Cleanly packed & covered', 'Fresh & safe to eat (within date)', 'Stored dry & hygienically'],
};

const FOOD_LABELS = {
  packaged_dry: 'Packaged Dry Goods',
  sealed_canned: 'Sealed / Canned',
  grains_pulses: 'Grains & Pulses',
  fresh_fruit: 'Fresh Fruit',
  baby_food: 'Baby Food',
};

const DESKS = ['Student Union Eco Desk', 'Library Ground Floor Desk', 'Hostel Block A Committee Table'];

const STATUS_STEP = { logged: 1, verified: 2, batched: 2, handed_over: 3, rejected: 0 };

function MilestoneHero({ milestone, t }) {
  const { formatted } = useCountdown(milestone?.doublePoints?.until);
  const active = milestone?.doublePoints?.active;

  return (
    <Card className="p-5 sm:p-6 bg-gradient-to-br from-hot-soft/75 via-white to-lime-soft/55 border-hot/25">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot mood={active ? 'celebrate' : 'happy'} size={64} float />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone="hot"><Gift className="w-3.5 h-3.5" /> Cycle #{milestone.cycle}</Pill>
              {active && (
                <Pill tone="eco" className="animate-pulse">
                  <Zap className="w-3.5 h-3.5" /> 2x CP · {formatted}
                </Pill>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-1.5 tabular-nums">
              {t('kitsCollected', { current: milestone.current, target: milestone.target })}
            </h1>
            <p className="text-sm text-muted mt-0.5">
              {active
                ? `${milestone.doublePoints.reason} — enjoy ${milestone.doublePoints.multiplier}x CP across campus!`
                : `${milestone.kitsToGo} more verified kit${milestone.kitsToGo === 1 ? '' : 's'} triggers a 24h Campus Double-Points Weekend!`}
            </p>
          </div>
        </div>
        <div className="text-left md:text-right shrink-0">
          <p className="text-3xl font-extrabold text-hot tabular-nums">{milestone.pct}%</p>
          <p className="text-[11px] font-semibold text-muted">to Campus 2x Event</p>
        </div>
      </div>

      <div className="mt-5">
        <ProgressBar value={milestone.current} max={milestone.target} tone="hot" height="h-4" />
      </div>
    </Card>
  );
}

export default function CharityPage() {
  const { user, meta, refreshUser } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const isStudent = user.role === 'student';

  const [milestone, setMilestone] = useState(null);
  const [drops, setDrops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [category, setCategory] = useState('clothes');
  const [checks, setChecks] = useState([]);
  const [items, setItems] = useState([{ name: '', qty: 2, foodType: 'grains_pulses' }]);
  const [kitCount, setKitCount] = useState(1);
  const [dropDesk, setDropDesk] = useState(DESKS[0]);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const [m, d] = await Promise.all([
        charityApi.milestone(),
        isStudent ? charityApi.mine() : charityApi.list({ limit: 30 }),
      ]);
      setMilestone(m.data);
      setDrops(d.data || []);
    } catch (err) {
      toast.error('Failed to load Charity Drive', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [isStudent, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const approvedFood = (meta?.foodTypes || []).filter((f) => f.approved).map((f) => f.id);
  const foodOptions = approvedFood.length ? approvedFood : Object.keys(FOOD_LABELS);
  const requiredChecks = QUALITY_CHECKS[category];
  const allChecked = requiredChecks.every((c) => checks.includes(c));

  const switchCategory = (cat) => {
    setCategory(cat);
    setChecks([]);
    setItems([{ name: '', qty: 2, foodType: foodOptions[0] }]);
  };

  const toggleCheck = (label) =>
    setChecks((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));

  const updateItem = (idx, key, val) =>
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: val } : row)));

  const addItem = () => setItems((prev) => [...prev, { name: '', qty: 1, foodType: foodOptions[0] }]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const estCp = Math.min(
    meta?.rules?.cp?.charityMaxPerDrop ?? 100,
    items.reduce((sum, i) => sum + (Number(i.qty) || 0) * (category === 'food' ? 8 : 5), 0),
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!allChecked) return toast.warn('Tick the quality checklist first', 'Helps our NGO partners hand kits straight out.');
    const cleaned = items
      .filter((i) => i.name.trim().length >= 2)
      .map((i) => ({
        name: i.name.trim(),
        qty: Number(i.qty) || 1,
        ...(category === 'food' ? { foodType: i.foodType } : {}),
      }));
    if (!cleaned.length) return toast.warn('Add at least one item');

    setSubmitting(true);
    try {
      await charityApi.log({ category, items: cleaned, kitCount: Number(kitCount), dropDesk, note });
      toast.celebrate(
        'Charity drop logged! 💚',
        `Drop it at ${dropDesk} so your Branch Incharge can verify & credit ~${estCp} CP.`,
      );
      setItems([{ name: '', qty: 2, foodType: foodOptions[0] }]);
      setChecks([]);
      setKitCount(1);
      setNote('');
      await Promise.all([load(), refreshUser()]);
    } catch (err) {
      toast.error('Could not log drop', apiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !milestone) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-44" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-5 h-96" />
          <Skeleton className="lg:col-span-7 h-96" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ThoughtNote id="charity-tip" emoji="🌷" title="Together to 2x CP">
        Every verified kit brings the whole campus closer to a 24-hour Double-Points celebration — and counts toward your +25% Weekly Circular Combo!
      </ThoughtNote>

      <MilestoneHero milestone={milestone} t={t} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Intake Form (Students) */}
        {isStudent && (
          <Card className="lg:col-span-5 p-5 sm:p-6">
            <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-eco" /> {t('logDonationTitle')}
            </h2>
            <p className="text-xs text-muted mt-0.5">{t('logDonationSub')}</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {/* Category Toggle */}
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'clothes', label: 'Clean Clothes', sub: '+5 CP / item', icon: Shirt },
                  { id: 'food', label: 'Approved Food', sub: '+8 CP / item', icon: Utensils },
                ].map(({ id, label, sub, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchCategory(id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      category === id ? 'bg-eco-soft/70 border-eco text-eco-dark' : 'bg-canvas border-line text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4 mb-1" />
                    <p className="text-xs font-extrabold">{label}</p>
                    <p className="text-[11px] opacity-75">{sub}</p>
                  </button>
                ))}
              </div>

              {/* Quality Checklist Pills */}
              <div>
                <p className="text-xs font-bold text-ink mb-2">Quality Checklist (tap all 3)</p>
                <div className="flex flex-wrap gap-1.5">
                  {requiredChecks.map((label) => {
                    const ok = checks.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleCheck(label)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          ok ? 'bg-eco text-white border-eco' : 'bg-canvas text-muted border-line hover:text-ink'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Items Builder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Items in this drop</span>
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1 text-xs font-bold text-eco hover:text-eco-dark cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add row
                  </button>
                </div>
                {items.map((row, idx) => (
                  <div key={idx} className="p-2.5 sm:p-0 rounded-xl sm:rounded-none bg-canvas/70 sm:bg-transparent border sm:border-0 border-line flex flex-col sm:flex-row gap-2 sm:items-center">
                    <input
                      required
                      value={row.name}
                      onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      placeholder={category === 'food' ? 'e.g. Dry Rice Pack 1kg / Biscuits' : 'e.g. Winter Hoodie'}
                      className="w-full sm:flex-1 px-3 py-2 rounded-xl border border-line bg-white sm:bg-canvas text-xs"
                    />
                    <div className="flex gap-2 items-center">
                      {category === 'food' && (
                        <select
                          value={row.foodType}
                          onChange={(e) => updateItem(idx, 'foodType', e.target.value)}
                          className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl border border-line bg-white sm:bg-canvas text-xs font-semibold"
                        >
                          {foodOptions.map((ft) => (
                            <option key={ft} value={ft}>{FOOD_LABELS[ft] || ft}</option>
                          ))}
                        </select>
                      )}
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={row.qty}
                        onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                        aria-label="Quantity"
                        className="w-20 sm:w-16 px-2.5 py-2 rounded-xl border border-line bg-white sm:bg-canvas text-xs font-bold text-center tabular-nums"
                      />
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="p-2 text-muted hover:text-urgent cursor-pointer"
                          aria-label="Remove row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">Kits Packed</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={kitCount}
                    onChange={(e) => setKitCount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm font-extrabold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink mb-1">Committee Desk</label>
                  <select
                    value={dropDesk}
                    onChange={(e) => setDropDesk(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-canvas text-xs font-semibold"
                  >
                    {DESKS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note (e.g. sizes M/L in green tote)"
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs"
              />

              <div className="p-3 rounded-xl bg-eco-soft/50 border border-eco/20 flex items-center justify-between text-xs">
                <span className="font-semibold text-eco-dark">Estimated Reward on Verification</span>
                <span className="font-extrabold text-eco tabular-nums">~{estCp} CP</span>
              </div>

              <Button type="submit" size="lg" disabled={submitting} className="w-full">
                <Sparkles className="w-4 h-4" /> {submitting ? 'Logging...' : 'Log Charity Drop'}
              </Button>
            </form>
          </Card>
        )}

        {/* Donation Tracker */}
        <Card className={`${isStudent ? 'lg:col-span-7' : 'lg:col-span-12'} p-6`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
                <Package className="w-5 h-5 text-hot" /> {isStudent ? 'My Donation Pipeline' : 'Campus Charity Drops'} ({drops.length})
              </h2>
              <p className="text-xs text-muted">Track every kit from Committee Desk → Verified CP → Partner NGO Handover.</p>
            </div>
          </div>

          {drops.length === 0 ? (
            <EmptyState
              mood="happy"
              title="No donations logged yet"
              body="Pack clean, wearable clothes or hygienically packed food to nudge campus closer to 2x CP! 🌱"
            />
          ) : (
            <div className="space-y-3.5">
              {drops.map((d) => {
                const step = STATUS_STEP[d.status] ?? 1;
                return (
                  <div key={d._id} className="p-4 rounded-2xl bg-canvas border border-line space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Pill tone={d.category === 'food' ? 'hot' : 'purple'}>{d.category}</Pill>
                          <Pill tone="neutral">{d.verifiedKits || d.kitCount} kit(s)</Pill>
                          {d.cpAwarded > 0 && <Pill tone="eco">+{d.cpAwarded} CP</Pill>}
                        </div>
                        <p className="text-sm font-extrabold text-ink mt-1.5">
                          {d.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                        </p>
                        <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" /> {timeAgo(d.createdAt)} · {d.dropDesk}
                          {d.donor?.name && ` · by ${d.donor.name}`}
                        </p>
                      </div>
                      {d.batchId?.ngoName && (
                        <Pill tone="lime">
                          <ShieldCheck className="w-3.5 h-3.5" /> {d.batchId.ngoName}
                        </Pill>
                      )}
                    </div>

                    {/* 3-Step Visual Pipeline */}
                    {d.status === 'rejected' ? (
                      <Pill tone="urgent">Rejected — {d.verificationNote || 'Did not meet desk checklist'}</Pill>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {[
                          { n: 1, label: 'Logged' },
                          { n: 2, label: 'Verified + CP' },
                          { n: 3, label: 'Handed to NGO' },
                        ].map((s) => (
                          <div key={s.n} className="space-y-1">
                            <div className={`h-1.5 rounded-full ${step >= s.n ? 'bg-eco' : 'bg-gray-200'}`} />
                            <p className={`text-[10px] font-bold ${step >= s.n ? 'text-eco-dark' : 'text-muted'}`}>
                              {s.label}
                            </p>
                          </div>
                        ))}
                      </div>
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
