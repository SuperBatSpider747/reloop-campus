import { useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { Card, Pill, Button } from './UI';

const BOTANICAL_BADGES = [
  { key: 'first_responder', flower: '🌺', title: 'First Responder', desc: 'Cleared an SOS hazard before the 60m timer expired', hint: 'Lock into any SOS bounty & finish before the clock hits 00:00.' },
  { key: 'trash_slayer', flower: '🌻', title: 'Trash Slayer', desc: '8+ verified campus cleanups', hint: 'Team up with a squad for 8 verified sweeps!' },
  { key: 'zero_waste_plug', flower: '🪴', title: 'Zero-Waste Plug', desc: '3+ Recycle Store sales & 3+ charity drops', hint: 'Keep dorm gear circulating & donate 3 kits.' },
  { key: 'combo_king', flower: '🪷', title: 'Combo Royalty', desc: 'Completed a full Weekly Circular Combo', hint: '1 Cleanup + 1 Store Listing + 1 Charity Drop in one week.' },
  { key: 'charity_champ', flower: '🌷', title: 'Kindness Dealer', desc: '5+ verified charity drops', hint: 'Bring 5 verified food/clothes drops to the eco desk.' },
  { key: 'steal_hunter', flower: '🌼', title: 'Steal Hunter', desc: 'Snagged a certified below-average Steal Deal', hint: 'Claim any orange "Steal Deal" listing in the Recycle Store.' },
  { key: 'streak_7', flower: '🌸', title: 'On a Roll', desc: '7-day eco-activity streak', hint: 'Complete one eco action each day for 7 days.' },
];

/**
 * Comforting, minimalist interactive plant & flower badge garden for the Student Hub.
 */
export default function EcoGardenCard({ badges = [], activeTitle, onEquipTitle, busy }) {
  const unlockedKeys = new Set(badges.map((b) => b.key));
  const [picked, setPicked] = useState(
    () => BOTANICAL_BADGES.find((b) => unlockedKeys.has(b.key)) || BOTANICAL_BADGES[0],
  );
  const unlockedCount = BOTANICAL_BADGES.filter((b) => unlockedKeys.has(b.key)).length;
  const isSelectedUnlocked = unlockedKeys.has(picked.key);

  return (
    <Card className="p-5 sm:p-6 bg-gradient-to-br from-white via-white to-lime-soft/35">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
            <span>🌿</span> Your Blooming Badge Garden
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Every badge blooms a new plant in your campus garden — tap any bloom to inspect or equip its Aura Title.
          </p>
        </div>
        <Pill tone="eco">
          <Sparkles className="w-3.5 h-3.5" /> {unlockedCount}/{BOTANICAL_BADGES.length} Bloomed
        </Pill>
      </div>

      {/* Interactive Flower Row */}
      <div className="mt-4 grid grid-cols-4 sm:grid-cols-7 gap-2">
        {BOTANICAL_BADGES.map((b) => {
          const unlocked = unlockedKeys.has(b.key);
          const selected = picked.key === b.key;
          const equipped = activeTitle === b.title;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setPicked(b)}
              className={`relative p-3 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                selected
                  ? 'bg-eco-soft/75 border-eco shadow-xs -translate-y-0.5'
                  : unlocked
                    ? 'bg-canvas border-line hover:border-eco/40'
                    : 'bg-canvas/50 border-dashed border-line opacity-60 hover:opacity-85'
              }`}
            >
              <span className={`text-2xl sm:text-3xl leading-none transition-transform ${unlocked ? '' : 'grayscale opacity-50'}`}>
                {unlocked ? b.flower : '🌱'}
              </span>
              <span className="text-[10px] font-bold text-ink truncate max-w-full">{b.title.split(' ')[0]}</span>
              {equipped && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-eco text-white flex items-center justify-center">
                  <CheckCircle2 className="w-3 h-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Bloom Inspector */}
      <div className="mt-4 p-3.5 rounded-2xl bg-canvas border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-3xl shrink-0">{isSelectedUnlocked ? picked.flower : '🌱'}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-extrabold text-ink">{picked.title}</p>
              <Pill tone={isSelectedUnlocked ? 'lime' : 'neutral'} className="!text-[10px]">
                {isSelectedUnlocked ? 'Bloomed' : <><Lock className="w-2.5 h-2.5" /> Growing</>}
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
            {activeTitle === picked.title ? 'Equipped Aura' : 'Equip Aura'}
          </Button>
        )}
      </div>
    </Card>
  );
}
