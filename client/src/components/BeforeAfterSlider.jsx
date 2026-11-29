import { useState } from 'react';
import { Columns2, MoveHorizontal } from 'lucide-react';

export default function BeforeAfterSlider({ beforeSrc, afterSrc, beforeLabel = 'Before', afterLabel = 'After Glow-Up' }) {
  const [pos, setPos] = useState(52);
  const [mode, setMode] = useState('slider'); // slider | side

  if (mode === 'side') {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="relative rounded-xl overflow-hidden bg-gray-100 aspect-[4/3] border border-line">
            <img src={beforeSrc} alt={beforeLabel} className="w-full h-full object-cover" />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-ink/80 text-white">
              {beforeLabel}
            </span>
          </div>
          <div className="relative rounded-xl overflow-hidden bg-gray-100 aspect-[4/3] border border-eco/30">
            <img src={afterSrc} alt={afterLabel} className="w-full h-full object-cover" />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-eco text-white">
              {afterLabel}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMode('slider')}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted hover:text-ink cursor-pointer"
        >
          <MoveHorizontal className="w-3.5 h-3.5" /> Switch to interactive slider
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-xl overflow-hidden bg-gray-100 border border-line select-none touch-none">
        {/* After (full underneath) */}
        <img src={afterSrc} alt={afterLabel} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />

        {/* Before (clipped from left) */}
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={beforeSrc} alt={beforeLabel} loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>

        {/* Labels */}
        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-ink/80 text-white backdrop-blur-xs">
          {beforeLabel}
        </span>
        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-eco text-white shadow-sm">
          {afterLabel}
        </span>

        {/* Divider line & touch handle */}
        <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow pointer-events-none" style={{ left: `${pos}%` }}>
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border-2 border-eco shadow-lg flex items-center justify-center text-eco">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>

        {/* Invisible range input for mouse + touch dragging */}
        <input
          type="range"
          min="5"
          max="95"
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Slide to compare before and after photos"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize touch-none"
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>Drag slider to compare</span>
        <button
          type="button"
          onClick={() => setMode('side')}
          className="inline-flex items-center gap-1 font-semibold hover:text-ink cursor-pointer"
        >
          <Columns2 className="w-3.5 h-3.5" /> Side-by-side
        </button>
      </div>
    </div>
  );
}
