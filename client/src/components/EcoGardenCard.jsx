import { useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { Card, Pill, Button } from './UI';

const BOTANICAL_BADGES = [
  { key: 'first_responder', flower: '🌺', title: 'First Responder', aura: 'from-rose-500/20 via-pink-400/10 to-amber-300/15 border-rose-400/45', desc: 'Cleared an SOS hazard before the 60m timer expired', hint: 'Lock into any SOS bounty & finish before the clock hits 00:00.' },
  { key: 'trash_slayer', flower: '🌻', title: 'Trash Slayer', aura: 'from-amber-400/25 via-yellow-300/10 to-lime-300/15 border-amber-400/45', desc: '8+ verified campus cleanups', hint: 'Team up with a squad for 8 verified sweeps!' },
  { key: 'zero_waste_plug', flower: '🪴', title: 'Zero-Waste Plug', aura: 'from-emerald-500/20 via-teal-400/10 to-lime-300/15 border-emerald-400/45', desc: '3+ Recycle Store sales & 3+ charity drops', hint: 'Keep dorm gear circulating & donate 3 kits.' },
  { key: 'combo_king', flower: '🪷', title: 'Combo Royalty', aura: 'from-fuchsia-500/20 via-purple-400/10 to-pink-300/15 border-fuchsia-400/45', desc: 'Completed a full Weekly Circular Combo', hint: '1 Cleanup + 1 Store Listing + 1 Charity Drop in one week.' },
  { key: 'charity_champ', flower: '🌷', title: 'Kindness Dealer', aura: 'from-pink-500/20 via-rose-400/10 to-orange-300/15 border-pink-400/45', desc: '5+ verified charity drops', hint: 'Bring 5 verified food/clothes drops to the eco desk.' },
  { key: 'steal_hunter', flower: '🌼', title: 'Steal Hunter', aura: 'from-yellow-400/25 via-amber-300/10 to-orange-300/15 border-yellow-400/45', desc: 'Snagged a certified below-average Steal Deal', hint: 'Claim any orange "Steal Deal" listing in the Recycle Store.' },
  { key: 'streak_7', flower: '🌸', title: 'On a Roll', aura: 'from-sky-400/20 via-pink-400/15 to-emerald-400/15 border-pink-400/45', desc: '7-day eco-activity streak', hint: 'Complete one eco action each day for 7 days.' },
];

/**
 * Flashy, Unified Blooming Badge Garden & Aura Title Showcase.
 */
export default function EcoGardenCard({ badges = [], activeTitle, onEquipTitle, busy }) {
  const unlockedKeys = new Set(badges.map((b) => b.key));
  const [picked, setPicked] = useState(
    () =>
      BOTANICAL_BADGES.find((b) => b.title === activeTitle) ||
      BOTANICAL_BADGES.find((b) => unlockedKeys.has(b.key)) ||
      BOTANICAL_BADGES[0],
  );
  const unlockedCount = BOTANICAL_BADGES.filter((b) => unlockedKeys.has(b.key)).length;
  const pct = Math.round((unlockedCount / BOTANICAL_BADGES.length) * 100);
  const isSelectedUnlocked = unlockedKeys.has(picked.key);

  return (
    <Card className="p-5 sm:p-6 bg-gradient-to-br from-white via-white to-lime-soft/45 relative overflow-hidden">
      <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-eco/12 blur-3xl pointer-events-none" />
      <div className="relative flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-ink flex items-center gap-2">
            <span>🌿</span> Blooming Badge Garden &amp; Aura Titles
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Every achievement blooms a radiant flower and unlocks its Aura Title — tap any slot to inspect or equip it.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {activeTitle && (
            <Pill tone="lime" className="shadow-xs">
              <Award className="w-3.5 h-3.5" /> Active Aura: {activeTitle}
            </Pill>
          )}
          <Pill tone="eco">
            <Sparkles className="w-3.5 h-3.5" /> {unlockedCount}/{BOTANICAL_BADGES.length} ({pct}%)
          </Pill>
        </div>
      </div>

      {/* Glowing Garden Progress Bar */}
      <div className="mt-3.5 h-2 rounded-full bg-line/70 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-eco via-lime to-amber-400 transition-all duration-500"
          style={{ width: `${Math.max(6, pct)}%` }}
        />
      </div>

      {/* Radiant Full-Label Badge Slots */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {BOTANICAL_BADGES.map((b) => {
          const unlocked = unlockedKeys.has(b.key);
          const selected = picked.key === b.key;
          const equipped = activeTitle === b.title;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setPicked(b)}
              className={`relative px-2.5 py-3.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-all duration-200 cursor-pointer active:scale-95 min-h-[104px] ${
                unlocked
                  ? `bg-gradient-to-br ${b.aura} ${
                      selected ? 'ring-2 ring-eco shadow-md -translate-y-1' : 'hover:-translate-y-0.5 hover:shadow-sm'
                    }`
                  : selected
                    ? 'bg-canvas border-ink/40 shadow-xs'
                    : 'bg-canvas/50 border-dashed border-line opacity-60 hover:opacity-85'
              }`}
            >
              <span className={`text-3xl leading-none drop-shadow-xs ${equipped ? 'animate-float' : ''} ${unlocked ? '' : 'grayscale opacity-50'}`}>
                {unlocked ? b.flower : '🌱'}
              </span>
              <span className="text-[11px] font-extrabold text-ink leading-tight">{b.title}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                  equipped
                    ? 'bg-eco text-white'
                    : unlocked
                      ? 'bg-white/80 text-eco-dark'
                      : 'text-muted'
                }`}
              >
                {equipped ? '★ Equipped' : unlocked ? 'Bloomed' : 'Locked'}
              </span>
              {equipped && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-eco text-white flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Bloom & Aura Inspector */}
      <div className={`mt-4 p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isSelectedUnlocked ? `bg-gradient-to-r ${picked.aura}` : 'bg-canvas border-line'}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="text-4xl shrink-0 drop-shadow-xs">{isSelectedUnlocked ? picked.flower : '🌱'}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-extrabold text-ink">{picked.title}</p>
              <Pill tone={isSelectedUnlocked ? 'lime' : 'neutral'} className="!text-[10px]">
                {isSelectedUnlocked ? '✨ Bloomed · Aura Ready' : <><Lock className="w-2.5 h-2.5" /> Growing</>}
              </Pill>
            </div>
            <p className="text-xs text-muted mt-0.5">
              {isSelectedUnlocked ? picked.desc : `How to bloom: ${picked.hint}`}
            </p>
          </div>
        </div>

        {isSelectedUnlocked && onEquipTitle && (
          <Button
            size="sm"
            variant={activeTitle === picked.title ? 'soft' : 'primary'}
            disabled={busy || activeTitle === picked.title}
            onClick={() => onEquipTitle(picked.title)}
            className="shrink-0"
          >
            <Award className="w-3.5 h-3.5" />
            {activeTitle === picked.title ? 'Equipped Aura' : 'Equip Aura Title'}
          </Button>
        )}
      </div>
    </Card>
  );
}
