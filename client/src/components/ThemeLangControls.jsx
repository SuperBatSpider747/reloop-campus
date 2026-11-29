import { useEffect, useRef, useState } from 'react';
import { Check, Languages, Moon, Sun } from 'lucide-react';
import { usePrefs } from '../context/PreferencesContext';

export default function ThemeLangControls({ compact = false }) {
  const { isDark, toggleTheme, lang, setLang, languages, t } = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const current = languages.find((l) => l.code === lang) || languages[0];

  return (
    <div className="flex items-center gap-1.5">
      {/* Language Switcher */}
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="h-9 px-2.5 flex items-center gap-1.5 rounded-xl bg-white border border-line hover:border-eco/50 text-ink text-xs font-bold transition-colors cursor-pointer"
          aria-label="Switch language"
          title="Language"
        >
          <Languages className="w-3.5 h-3.5 text-eco" />
          <span>{compact ? current.short : current.label}</span>
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-40 bg-white rounded-2xl border border-line shadow-xl overflow-hidden z-50 animate-toast py-1">
            {languages.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setLang(item.code);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active ? 'bg-eco-soft text-eco-dark' : 'text-ink hover:bg-canvas'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span>{item.flag}</span>
                    <span>{item.label}</span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-eco" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dark / Light Mode Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-line hover:border-eco/50 text-ink transition-colors cursor-pointer"
        aria-label={isDark ? t('lightMode') : t('darkMode')}
        title={isDark ? t('lightMode') : t('darkMode')}
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-ink" />}
      </button>
    </div>
  );
}
