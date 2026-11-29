import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LANGUAGES, TRANSLATIONS } from '../i18n/translations';

const THEME_KEY = 'reloop_theme';
const LANG_KEY = 'reloop_lang';

const PreferencesContext = createContext(null);

function initialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function initialLang() {
  const saved = localStorage.getItem(LANG_KEY);
  return TRANSLATIONS[saved] ? saved : 'en';
}

export function PreferencesProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);
  const [lang, setLangState] = useState(initialLang);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(THEME_KEY, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0B110E' : '#FAF9F6');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  const toggleTheme = useCallback(() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
  const setLang = useCallback((code) => {
    if (TRANSLATIONS[code]) setLangState(code);
  }, []);

  const t = useCallback(
    (key, vars) => {
      let str = TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replaceAll(`{${k}}`, String(v ?? ''));
        }
      }
      return str;
    },
    [lang],
  );

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      toggleTheme,
      lang,
      setLang,
      languages: LANGUAGES,
      t,
    }),
    [theme, toggleTheme, lang, setLang, t],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePrefs must be used inside PreferencesProvider');
  return ctx;
}
