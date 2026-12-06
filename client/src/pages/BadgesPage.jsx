import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, Flame, Lock, Sparkles, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { userApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import { Button, Card, Pill, ProgressBar } from '../components/UI';

const BADGE_CATALOG = [
  {
    key: 'first_responder',
    flower: '🌺',
    title: 'First Responder',
    rarity: 'Epic',
    xp: 180,
    aura: 'from-rose-500/20 via-pink-400/10 to-amber-300/15 border-rose-400/45',
    desc: 'Cleared an SOS hazard before the 60-minute timer expired.',
    hint: 'Join a live 60m SOS bounty & upload proof before 00:00.',
    actionTo: '/waste',
    actionLabel: 'Check SOS Bounties',
    progress: (u) => ({ cur: Math.min(1, u.stats?.sosResponses ?? 0), max: 1, unit: 'SOS clutch' }),
  },
  {
    key: 'trash_slayer',
    flower: '🌻',
    title: 'Trash Slayer',
    rarity: 'Epic',
    xp: 220,
    aura: 'from-amber-400/25 via-yellow-300/10 to-lime-300/15 border-amber-400/45',
    desc: 'Completed 8+ verified campus cleanups.',
    hint: 'Team up with a squad for 8 verified campus sweeps.',
    actionTo: '/waste',
    actionLabel: 'Join a Cleanup',
    progress: (u) => ({ cur: Math.min(8, u.stats?.cleanups ?? 0), max: 8, unit: 'cleanups' }),
  },
  {
    key: 'zero_waste_plug',
    flower: '🪴',
    title: 'Zero-Waste Plug',
    rarity: 'Rare',
    xp: 200,
    aura: 'from-emerald-500/20 via-teal-400/10 to-lime-300/15 border-emerald-400/45',
    desc: 'Completed 3+ Recycle Store sales & 3+ verified charity drops.',
    hint: 'Sell 3 dorm items in the Store and verify 3 charity drops.',
    actionTo: '/store',
    actionLabel: 'Open Recycle Store',
    progress: (u) => ({
      cur: Math.min(3, u.stats?.sales ?? 0) + Math.min(3, u.stats?.charityDrops ?? 0),
      max: 6,
      unit: 'circular moves',
    }),
  },
  {
    key: 'combo_king',
    flower: '🪷',
    title: 'Combo Royalty',
    rarity: 'Legendary',
    xp: 260,
    aura: 'from-fuchsia-500/20 via-purple-400/10 to-pink-300/15 border-fuchsia-400/45',
    desc: 'Finished all 3 loops in a single Weekly Circular Combo.',
    hint: '1 Verified Cleanup + 1 Store Listing + 1 Verified Charity Drop in one week.',
    actionTo: '/',
    actionLabel: 'View Weekly Combo',
    progress: (u) => ({
      cur: [u.combo?.cleanup, u.combo?.listing, u.combo?.charity].filter(Boolean).length,
      max: 3,
      unit: 'weekly loops',
    }),
  },
  {
    key: 'charity_champ',
    flower: '🌷',
    title: 'Kindness Dealer',
    rarity: 'Rare',
    xp: 160,
    aura: 'from-pink-500/20 via-rose-400/10 to-orange-300/15 border-pink-400/45',
    desc: 'Delivered 5+ verified charity drops to the campus eco desk.',
    hint: 'Log and verify 5 clothes/food/books drops.',
    actionTo: '/charity',
    actionLabel: 'Log Charity Drop',
    progress: (u) => ({ cur: Math.min(5, u.stats?.charityDrops ?? 0), max: 5, unit: 'verified drops' }),
  },
  {
    key: 'steal_hunter',
    flower: '🌼',
    title: 'Steal Hunter',
    rarity: 'Rare',
    xp: 150,
    aura: 'from-yellow-400/25 via-amber-300/10 to-orange-300/15 border-yellow-400/45',
    desc: 'Snagged a certified below-average Steal Deal in the Recycle Store.',
    hint: 'Claim any Steal Deal listing in the Recycle Store.',
    actionTo: '/store',
    actionLabel: 'Hunt Steal Deals',
    progress: (u, unlocked) => ({ cur: unlocked ? 1 : 0, max: 1, unit: 'steal claimed' }),
  },
  {
    key: 'streak_7',
    flower: '🌸',
    title: 'On a Roll',
    rarity: 'Epic',
    xp: 210,
    aura: 'from-sky-400/20 via-pink-400/15 to-emerald-400/15 border-pink-400/45',
    desc: 'Kept a 7-day eco-activity streak alive.',
    hint: 'Complete one verified eco action each day for 7 days.',
    actionTo: '/',
    actionLabel: 'Keep Streak Going',
    progress: (u) => ({ cur: Math.min(7, u.streak?.longest ?? u.streak?.current ?? 0), max: 7, unit: 'streak days' }),
  },
];

const ECO_RANKS = [
  { name: 'Seedling', emoji: '🌱', minXp: 0 },
  { name: 'Sprout', emoji: '🌿', minXp: 250 },
  { name: 'Potted Keeper', emoji: '🪴', minXp: 550 },
  { name: 'Canopy Guardian', emoji: '🌳', minXp: 900 },
  { name: 'Campus Legend', emoji: '🌺', minXp: 1300 },
];

export default function BadgesPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [busyTitle, setBusyTitle] = useState(null);
  const [filter, setFilter] = useState('all'); // all | bloomed | growing

  const unlockedKeys = new Set((user.badges || []).map((b) => b.key));
  const bloomedCount = BADGE_CATALOG.filter((b) => unlockedKeys.has(b.key)).length;

  // Gamified XP calculation from blooms + lifetime stats
  const badgeXp = BADGE_CATALOG.reduce((sum, b) => sum + (unlockedKeys.has(b.key) ? b.xp : 0), 0);
  const activityXp = (user.stats?.cleanups ?? 0) * 35 + (user.stats?.charityDrops ?? 0) * 25 + (user.stats?.sales ?? 0) * 20;
  const totalXp = badgeXp + activityXp;

  let currentRank = ECO_RANKS[0];
  let nextRank = ECO_RANKS[1];
  for (let i = 0; i < ECO_RANKS.length; i += 1) {
    if (totalXp >= ECO_RANKS[i].minXp) {
      currentRank = ECO_RANKS[i];
      nextRank = ECO_RANKS[i + 1] || null;
    }
  }
  const rankSpan = nextRank ? nextRank.minXp - currentRank.minXp : 1;
  const rankProgress = nextRank ? totalXp - currentRank.minXp : 1;

  async function handleEquip(title) {
    setBusyTitle(title);
    try {
      await userApi.updateMe({ activeTitle: title });
      await refreshUser();
      toast.celebrate(`Aura equipped: ${title} 🌿`, 'Now gleaming next to your name on the leaderboard.');
    } catch (err) {
      toast.error('Could not equip Aura Title', apiError(err));
    } finally {
      setBusyTitle(null);
    }
  }

  const visibleBadges = BADGE_CATALOG.filter((b) => {
    const ok = unlockedKeys.has(b.key);
    if (filter === 'bloomed') return ok;
    if (filter === 'growing') return !ok;
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Gamified Botanical Rank Hero */}
      <Card className="p-5 sm:p-7 bg-gradient-to-br from-white via-white to-lime-soft/55 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-eco/15 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Mascot mood={bloomedCount >= 4 ? 'celebrate' : 'happy'} size={66} float className="shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Pill tone="eco">{currentRank.emoji} Rank: {currentRank.name}</Pill>
                <Pill tone="lime">
                  <Award className="w-3.5 h-3.5" /> Active Aura: {user.auraTitle || 'New Sprout'}
                </Pill>
                <Pill tone="hot">
                  <Flame className="w-3.5 h-3.5" /> {user.streak?.current ?? 0}d Streak
                </Pill>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mt-2">
                🌿 Blooming Badge Garden
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-0.5">
                Every eco-move grows a botanical badge and unlocks its wearable Aura Title across campus.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-card border border-line px-4 py-3 text-center">
              <p className="text-xl font-extrabold text-eco tabular-nums">{bloomedCount}/{BADGE_CATALOG.length}</p>
              <p className="text-[11px] font-semibold text-muted">Bloomed 🌸</p>
            </div>
            <div className="rounded-2xl bg-card border border-line px-4 py-3 text-center">
              <p className="text-xl font-extrabold text-ink tabular-nums">{totalXp}</p>
              <p className="text-[11px] font-semibold text-muted">Garden XP ✨</p>
            </div>
            <div className="rounded-2xl bg-card border border-line px-4 py-3 text-center">
              <p className="text-xl font-extrabold text-hot tabular-nums">{user.streak?.longest ?? 0}d</p>
              <p className="text-[11px] font-semibold text-muted">Best Streak 🔥</p>
            </div>
          </div>
        </div>

        {/* Eco Rank Roadmap Progress Bar */}
        <div className="mt-5 p-4 rounded-2xl bg-canvas/85 border border-line space-y-2.5">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2">
            <span className="font-extrabold text-ink">
              {currentRank.emoji} {currentRank.name}
              {nextRank ? ` → ${nextRank.emoji} ${nextRank.name}` : ' · Max Botanical Rank!'}
            </span>
            <span className="font-bold text-eco tabular-nums">
              {nextRank ? `${nextRank.minXp - totalXp} XP to level up` : '🏆 Fully Bloomed'}
            </span>
          </div>
          <ProgressBar value={rankProgress} max={rankSpan} height="h-3" />
          <div className="flex items-center justify-between text-[10px] font-semibold text-muted pt-0.5">
            {ECO_RANKS.map((r) => (
              <span key={r.name} className={totalXp >= r.minXp ? 'text-eco-dark font-extrabold' : ''}>
                {r.emoji} {r.name}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2">
          {[
            { id: 'all', label: `🪴 All Badges (${BADGE_CATALOG.length})` },
            { id: 'bloomed', label: `🌸 Bloomed (${bloomedCount})` },
            { id: 'growing', label: `🌱 Growing (${BADGE_CATALOG.length - bloomedCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                filter === f.id ? 'bg-ink text-white border-ink' : 'bg-white text-muted border-line hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Link to="/leaderboard" className="text-xs font-bold text-eco-dark hover:underline inline-flex items-center gap-1">
          <Trophy className="w-3.5 h-3.5" /> See your Aura on Turf &amp; Ranks <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Gamified Badge Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleBadges.map((b) => {
          const unlocked = unlockedKeys.has(b.key);
          const equipped = user.auraTitle === b.title;
          const prog = b.progress(user, unlocked);
          const earnedMeta = (user.badges || []).find((x) => x.key === b.key);

          return (
            <Card
              key={b.key}
              hover
              className={`p-5 flex flex-col justify-between relative overflow-hidden ${
                unlocked
                  ? `bg-gradient-to-br ${b.aura} ${equipped ? 'ring-2 ring-eco shadow-md' : ''}`
                  : 'bg-card border-dashed'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-4xl border ${
                      unlocked ? 'bg-white/80 border-white/60 shadow-xs' : 'bg-canvas border-line grayscale opacity-60'
                    }`}
                  >
                    <span className={equipped ? 'animate-float' : ''}>{unlocked ? b.flower : '🌱'}</span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Pill tone={b.rarity === 'Legendary' ? 'purple' : b.rarity === 'Epic' ? 'hot' : 'eco'} className="!text-[10px]">
                      {b.rarity} · +{b.xp} XP
                    </Pill>
                    {equipped ? (
                      <Pill tone="eco" className="!text-[10px]">
                        <CheckCircle2 className="w-3 h-3" /> Equipped Aura
                      </Pill>
                    ) : unlocked ? (
                      <Pill tone="lime" className="!text-[10px]">
                        <Sparkles className="w-3 h-3" /> Bloomed
                      </Pill>
                    ) : (
                      <Pill tone="neutral" className="!text-[10px]">
                        <Lock className="w-3 h-3" /> Growing
                      </Pill>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-extrabold text-ink mt-3.5">{b.title}</h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">{unlocked ? b.desc : b.hint}</p>

                {/* Live Progress Meter */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-muted">Progress</span>
                    <span className={unlocked ? 'text-eco-dark tabular-nums' : 'text-ink tabular-nums'}>
                      {unlocked ? `${prog.max}/${prog.max}` : `${prog.cur}/${prog.max}`} {prog.unit}
                    </span>
                  </div>
                  <ProgressBar
                    value={unlocked ? prog.max : prog.cur}
                    max={prog.max}
                    tone={unlocked ? 'eco' : 'hot'}
                    height="h-2"
                  />
                </div>
              </div>

              <div className="mt-4 pt-3.5 border-t border-line/70 flex items-center justify-between gap-2">
                {unlocked ? (
                  <>
                    <span className="text-[10px] font-semibold text-muted">
                      {earnedMeta?.earnedAt ? `Bloomed ${new Date(earnedMeta.earnedAt).toLocaleDateString()}` : 'Unlocked'}
                    </span>
                    <Button
                      size="sm"
                      variant={equipped ? 'soft' : 'primary'}
                      disabled={equipped || busyTitle === b.title}
                      onClick={() => handleEquip(b.title)}
                    >
                      <Award className="w-3.5 h-3.5" />
                      {equipped ? 'Active Aura' : busyTitle === b.title ? 'Equipping...' : 'Equip Aura'}
                    </Button>
                  </>
                ) : (
                  <Link
                    to={b.actionTo}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-canvas border border-line hover:border-eco/50 text-xs font-bold text-ink transition-colors"
                  >
                    {b.actionLabel} <ArrowRight className="w-3.5 h-3.5 text-eco" />
                  </Link>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
