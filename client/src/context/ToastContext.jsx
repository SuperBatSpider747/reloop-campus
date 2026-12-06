import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import Mascot from '../components/Mascot';

const ToastContext = createContext(null);

let idSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (title, opts = {}) => {
      const id = ++idSeq;
      const toast = {
        id,
        title,
        body: opts.body || '',
        tone: opts.tone || 'eco', // eco | celebrate | hot | urgent | neutral
      };
      setToasts((prev) => [...prev.slice(-3), toast]);
      setTimeout(() => dismiss(id), opts.duration || 4200);
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (title, body) => push(title, { body, tone: 'eco' }),
      celebrate: (title, body) => push(title, { body, tone: 'celebrate', duration: 5200 }),
      warn: (title, body) => push(title, { body, tone: 'hot' }),
      error: (title, body) => push(title, { body, tone: 'urgent', duration: 5000 }),
      info: (title, body) => push(title, { body, tone: 'neutral' }),
    }),
    [push],
  );

  const styles = {
    eco: 'border-eco/30 bg-white',
    celebrate: 'border-eco bg-gradient-to-r from-eco-soft/90 via-white to-lime-soft/80',
    hot: 'border-hot/40 bg-white',
    urgent: 'border-urgent/40 bg-white',
    neutral: 'border-line bg-white',
  };

  const moodFor = (tone) => {
    if (tone === 'celebrate') return 'celebrate';
    if (tone === 'urgent' || tone === 'hot') return 'urgent';
    return 'happy';
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-[120] flex flex-col gap-2.5 sm:max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto animate-toast flex items-start gap-3 rounded-2xl border p-3.5 shadow-lg ${styles[t.tone]}`}
          >
            <Mascot mood={moodFor(t.tone)} size={36} className="shrink-0 -mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink leading-snug">{t.title}</p>
              {t.body && <p className="text-xs text-muted mt-0.5 leading-relaxed">{t.body}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-muted hover:text-ink p-1 rounded-lg transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
