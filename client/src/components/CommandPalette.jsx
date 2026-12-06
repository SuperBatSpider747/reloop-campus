import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  CornerDownLeft,
  Gift,
  HelpCircle,
  Languages,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  MessageCircle,
  Moon,
  Recycle,
  Search,
  ShoppingBag,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PreferencesContext';
import { preloadRoute } from '../routes/preload';

export default function CommandPalette({ open, onClose }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme, languages, setLang, t } = usePrefs();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo(() => {
    if (!user) return [];
    const navItems = [
      { id: 'hub', group: 'Navigate', label: user.role === 'admin' ? t('navControlRoom') : user.role === 'incharge' ? t('navBranchHub') : t('navHub'), hint: 'Dashboard & stats', icon: LayoutGrid, run: () => navigate('/') },
      { id: 'waste', group: 'Navigate', label: t('navWaste'), hint: 'SOS bounties, QR pass & glow-ups', icon: Recycle, path: '/waste', run: () => navigate('/waste') },
      { id: 'squads', group: 'Navigate', label: 'Cleanup Squads', hint: 'Apply & team up (+15% Synergy CP)', icon: Users, path: '/squads', run: () => navigate('/squads') },
      { id: 'store', group: 'Navigate', label: t('navStore'), hint: 'Drop of the Day, steals & escrow', icon: ShoppingBag, path: '/store', run: () => navigate('/store') },
      { id: 'charity', group: 'Navigate', label: t('navCharity'), hint: 'Milestone meter & donations', icon: Gift, path: '/charity', run: () => navigate('/charity') },
      ...(user.role === 'student'
        ? [{ id: 'badges', group: 'Navigate', label: 'Badge Garden & Aura Titles 🌿', hint: 'Eco rank, XP & bloomed badges', icon: Award, path: '/badges', run: () => navigate('/badges') }]
        : []),
      { id: 'forum', group: 'Navigate', label: 'Eco Lounge Forum', hint: 'Public chat, ideas & shoutouts', icon: MessageCircle, path: '/forum', run: () => navigate('/forum') },
      { id: 'ranks', group: 'Navigate', label: t('navRanks'), hint: 'Turf map & podiums', icon: Trophy, path: '/leaderboard', run: () => navigate('/leaderboard') },
      ...(user.role !== 'admin'
        ? [{ id: 'support', group: 'Navigate', label: 'Contact Admin (Official Query)', hint: 'File complaint, CP dispute or request', icon: LifeBuoy, path: '/support', run: () => navigate('/support') }]
        : []),
      { id: 'help', group: 'Navigate', label: 'Help & Role Handbook', hint: 'Guides for Student, Incharge & Admin', icon: HelpCircle, path: '/help', run: () => navigate('/help') },
      ...(user.role === 'admin'
        ? [{ id: 'branch', group: 'Navigate', label: t('navBranchView'), hint: 'Inspect any branch console', icon: Building2, path: '/branch', run: () => navigate('/branch') }]
        : []),
    ];

    const prefsItems = [
      {
        id: 'theme',
        group: 'Preferences',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: 'Instant theme toggle',
        icon: isDark ? Sun : Moon,
        run: () => toggleTheme(),
      },
      ...languages.map((l) => ({
        id: `lang-${l.code}`,
        group: 'Language',
        label: `Language: ${l.flag} ${l.label}`,
        hint: l.code.toUpperCase(),
        icon: Languages,
        run: () => setLang(l.code),
      })),
      {
        id: 'logout',
        group: 'Account',
        label: t('logout'),
        hint: 'Switch demo role or sign out',
        icon: LogOut,
        run: () => {
          logout();
          navigate('/login');
        },
      },
    ];

    return [...navItems, ...prefsItems];
  }, [user, isDark, toggleTheme, languages, setLang, logout, navigate, t]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => `${a.label} ${a.hint} ${a.group}`.toLowerCase().includes(q));
  }, [actions, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => (filtered.length ? (s + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => (filtered.length ? (s - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selected]) {
        e.preventDefault();
        filtered[selected].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selected, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-ink/50 backdrop-blur-[3px]"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-lg bg-white rounded-3xl border border-line shadow-2xl overflow-hidden animate-toast">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line bg-canvas/60">
          <Search className="w-4 h-4 text-eco shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, toggle dark mode, change language..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-muted hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No matching commands found.</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selected;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => {
                    setSelected(idx);
                    if (item.path) preloadRoute(item.path, user?.role);
                  }}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                    active ? 'bg-eco-soft text-eco-dark' : 'text-ink hover:bg-canvas'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-eco text-white' : 'bg-canvas border border-line text-muted'}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{item.label}</p>
                      <p className="text-[11px] text-muted truncate">{item.hint}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{item.group}</span>
                    {active && <CornerDownLeft className="w-3.5 h-3.5 text-eco" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-line bg-canvas/60 flex items-center justify-between text-[10px] text-muted font-semibold">
          <span>↑↓ navigate · ↵ select · esc close</span>
          <span>ReLoop Quick Jump</span>
        </div>
      </div>
    </div>
  );
}
