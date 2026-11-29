import { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';

const STORAGE_PREFIX = 'reloop_tip_dismissed_';

export function resetAllThoughtNotes() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(STORAGE_PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}

/**
 * Soft, dismissible Loopie thought-note to gently guide users across pages without visual clutter.
 */
export default function ThoughtNote({ id, emoji = '🌿', title = 'Quick tip', children }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(`${STORAGE_PREFIX}${id}`) === '1');
  if (hidden) return null;

  const dismiss = () => {
    localStorage.setItem(`${STORAGE_PREFIX}${id}`, '1');
    setHidden(true);
  };

  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-eco-soft/55 via-card to-lime-soft/45 border border-eco/20 text-xs">
      <div className="flex items-start gap-2.5 min-w-0">
        <span className="text-base leading-none mt-0.5 shrink-0" aria-hidden="true">{emoji}</span>
        <div className="min-w-0 leading-relaxed">
          <span className="font-extrabold text-eco-dark inline-flex items-center gap-1 mr-1.5">
            <Lightbulb className="w-3.5 h-3.5" /> {title}:
          </span>
          <span className="text-ink/90">{children}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="text-muted hover:text-ink p-1 rounded-lg transition-colors cursor-pointer shrink-0"
        title="Dismiss tip"
        aria-label="Dismiss tip"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
