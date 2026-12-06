import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import Mascot from './Mascot';

export function Card({ children, className = '', hover = false, ...rest }) {
  return (
    <div
      className={`bg-card border border-line rounded-2xl shadow-[var(--shadow-card)] ${
        hover ? 'transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-eco/50 hover:shadow-lg' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

const PILL_TONES = {
  eco: 'bg-eco-soft text-eco-dark border-eco/20',
  lime: 'bg-lime-soft text-[#3F6212] border-lime/30',
  hot: 'bg-hot-soft text-[#C2410C] border-hot/25',
  urgent: 'bg-urgent-soft text-[#B91C1C] border-urgent/25',
  ink: 'bg-ink text-white border-ink',
  neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function Pill({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${
        PILL_TONES[tone] || PILL_TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

const BTN_VARIANTS = {
  primary: 'bg-eco text-white hover:bg-eco-dark shadow-[var(--shadow-pop)] active:scale-[0.98]',
  dark: 'bg-ink text-white hover:bg-gray-800 active:scale-[0.98]',
  hot: 'bg-hot text-white hover:bg-orange-600 active:scale-[0.98]',
  urgent: 'bg-urgent text-white hover:bg-red-600 active:scale-[0.98]',
  soft: 'bg-eco-soft text-eco-dark hover:bg-eco/20 active:scale-[0.98]',
  outline: 'bg-white text-ink border border-line hover:border-ink/30 hover:bg-canvas active:scale-[0.98]',
  ghost: 'text-muted hover:text-ink hover:bg-gray-100',
};

export function Button({ children, variant = 'primary', size = 'md', className = '', disabled, ...rest }) {
  const sizes = {
    sm: 'px-3.5 py-2 text-xs rounded-xl gap-1.5 min-h-[38px]',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2 min-h-[44px]',
    lg: 'px-5 py-3 text-sm rounded-2xl gap-2 min-h-[48px]',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center font-semibold transition-[transform,background-color,border-color,opacity] duration-150 cursor-pointer touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${
        BTN_VARIANTS[variant] || BTN_VARIANTS.primary
      } ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'eco', height = 'h-3', className = '' }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  const fills = {
    eco: 'bg-gradient-to-r from-eco to-lime',
    hot: 'bg-gradient-to-r from-hot to-amber-400',
    urgent: 'bg-gradient-to-r from-urgent to-hot',
    ink: 'bg-ink',
  };
  return (
    <div className={`w-full ${height} rounded-full bg-gray-100 overflow-hidden border border-black/5 ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${fills[tone] || fills.eco}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-ink/50 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        className={`w-full ${maxWidth} bg-white rounded-t-3xl sm:rounded-3xl border-t sm:border border-line shadow-2xl overflow-hidden animate-sheet sm:animate-toast max-h-[92dvh] flex flex-col pb-safe sm:pb-0`}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 bg-canvas/60">
          <div className="w-10 h-1 rounded-full bg-gray-300" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-3.5 sm:py-4 border-b border-line bg-canvas/60">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-extrabold text-ink tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-1 rounded-xl text-muted hover:text-ink hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Skeleton({ className = 'h-24 w-full' }) {
  return <div className={`animate-pulse rounded-2xl bg-gray-200/70 ${className}`} />;
}

export function EmptyState({ title, body, mood = 'idle', action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-white/70 border border-dashed border-line rounded-2xl">
      <Mascot mood={mood} size={72} float />
      <h4 className="mt-3 text-base font-bold text-ink">{title}</h4>
      {body && <p className="mt-1 text-sm text-muted max-w-sm">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function timeAgo(date) {
  if (!date) return '';
  const diff = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function AvatarSticker({ name = '?', color = '#16A34A', size = 'md' }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const sizes = { sm: 'w-7 h-7 text-[11px]', md: 'w-9 h-9 text-xs', lg: 'w-12 h-12 text-sm' };
  return (
    <div
      className={`${sizes[size]} rounded-full font-extrabold text-white flex items-center justify-center shrink-0 ring-2 ring-white shadow-sm`}
      style={{ backgroundColor: color }}
    >
      {initials}
    </div>
  );
}
