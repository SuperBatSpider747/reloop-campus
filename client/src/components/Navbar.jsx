import { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Flame,
  Gift,
  LayoutGrid,
  LogOut,
  Recycle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Zap,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PreferencesContext';
import Mascot from './Mascot';
import ThemeLangControls from './ThemeLangControls';
import { Pill, timeAgo } from './UI';

export default function Navbar() {
  const { user, meta, logout, notifications, unreadCount, markRead, markAllRead, refreshNotifications } = useAuth();
  const { t } = usePrefs();
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user) return null;

  const isStudent = user.role === 'student';
  const isIncharge = user.role === 'incharge';
  const isAdmin = user.role === 'admin';

  const doublePts = meta?.rules?.events?.doublePointsActive;
  const comboDone = user.combo?.boostActive;
  const comboSteps = [user.combo?.cleanup, user.combo?.listing, user.combo?.charity].filter(Boolean).length;

  const navLinks = [
    { to: '/', label: isAdmin ? t('navControlRoom') : isIncharge ? t('navBranchHub') : t('navHub'), short: t('navHub'), icon: LayoutGrid, end: true },
    { to: '/waste', label: t('navWaste'), short: t('navWasteShort'), icon: Recycle },
    { to: '/store', label: t('navStore'), short: t('navStoreShort'), icon: ShoppingBag },
    { to: '/charity', label: t('navCharity'), short: t('navCharityShort'), icon: Gift },
    { to: '/leaderboard', label: t('navRanks'), short: t('navRanksShort'), icon: Trophy },
    ...(isAdmin ? [{ to: '/branch', label: t('navBranchView'), short: t('navBranchShort'), icon: Building2 }] : []),
  ];

  const roleBadge = {
    student: { label: `${user.branch || 'Student'} Student`, tone: 'eco' },
    incharge: { label: `${user.branch} Incharge`, tone: 'hot' },
    admin: { label: 'Admin', tone: 'ink' },
  }[user.role];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Sticky Compact Top Bar */}
      <header className="sticky top-0 z-40 bg-canvas/90 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Brand */}
          <NavLink to="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-eco-soft border border-eco/20 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Mascot mood={doublePts ? 'celebrate' : 'happy'} size={32} />
            </div>
            <div className="leading-tight hidden xs:block sm:block">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-ink block">
                ReLoop<span className="text-eco">.</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-muted block">{t('brandSub')}</span>
            </div>
          </NavLink>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1 bg-white border border-line rounded-2xl p-1 shadow-xs">
            {navLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive ? 'bg-ink text-white shadow-xs' : 'text-muted hover:text-ink hover:bg-canvas'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Status Pills + Theme/Lang + Notifications */}
          <div className="flex items-center gap-1.5">
            {doublePts && (
              <Pill tone="hot" className="hidden xl:inline-flex animate-pulse">
                <Zap className="w-3.5 h-3.5" /> {t('doublePtsLive')}
              </Pill>
            )}

            {isStudent && (
              <>
                <NavLink to="/" className="hidden md:inline-flex">
                  <Pill tone={comboDone ? 'lime' : 'neutral'} className="cursor-pointer hover:border-eco/40">
                    <Sparkles className="w-3.5 h-3.5 text-eco" />
                    {comboDone ? '+25% Combo' : `${comboSteps}/3`}
                  </Pill>
                </NavLink>
                <div className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-eco text-white text-xs font-extrabold tabular-nums shadow-[var(--shadow-pop)]">
                  <Flame className="w-3.5 h-3.5 fill-lime text-lime" />
                  {user.cpBalance.toLocaleString()} <span className="hidden sm:inline">CP</span>
                </div>
              </>
            )}

            {!isStudent && (
              <Pill tone={roleBadge.tone} className="hidden sm:inline-flex text-[11px]">
                {isAdmin && <ShieldCheck className="w-3.5 h-3.5" />}
                {roleBadge.label}
              </Pill>
            )}

            <ThemeLangControls compact />

            {/* Notification Bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => {
                  setBellOpen((o) => !o);
                  if (!bellOpen) refreshNotifications();
                }}
                className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-line hover:border-ink/30 text-ink transition-colors cursor-pointer"
                aria-label={t('pingsTitle')}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-urgent text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-2xl border border-line shadow-2xl overflow-hidden z-50 animate-toast">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-canvas/70">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      {t('pingsTitle')} ({unreadCount} {t('unread')})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-eco hover:text-eco-dark cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> {t('markAllRead')}
                      </button>
                    )}
                  </div>
                  <div className="max-h-[65dvh] sm:max-h-80 overflow-y-auto divide-y divide-line">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-muted">{t('allQuiet')}</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => !n.read && markRead(n._id)}
                          className={`w-full text-left px-4 py-3.5 hover:bg-canvas/70 transition-colors cursor-pointer ${
                            n.read ? 'opacity-65' : 'bg-eco-soft/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-ink">{n.title}</p>
                            <span className="text-[10px] text-muted shrink-0">{timeAgo(n.createdAt)}</span>
                          </div>
                          {n.body && <p className="text-xs text-muted mt-0.5 leading-relaxed">{n.body}</p>}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title={t('logout')}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-line hover:border-urgent/40 hover:text-urgent text-muted transition-colors cursor-pointer"
              aria-label={t('logout')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Live 2x Event Ticker */}
        {doublePts && (
          <div className="xl:hidden bg-gradient-to-r from-hot to-amber-500 text-white text-[11px] font-extrabold text-center py-1 px-3 flex items-center justify-center gap-1.5">
            <Zap className="w-3.5 h-3.5 fill-white" /> {t('doublePtsBanner')}
          </div>
        )}
      </header>

      {/* Native-Style Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-line shadow-[0_-4px_24px_rgb(17_24_39/0.06)] pb-safe"
      >
        <div
          className="grid items-center px-1.5 pt-1.5"
          style={{ gridTemplateColumns: `repeat(${navLinks.length}, minmax(0, 1fr))` }}
        >
          {navLinks.map(({ to, short, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all touch-manipulation ${
                  isActive ? 'text-eco-dark' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`w-10 h-7 rounded-full flex items-center justify-center transition-all ${
                      isActive ? 'bg-eco-soft text-eco scale-105' : ''
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.5 : 2} />
                  </span>
                  <span className={`text-[10px] leading-none truncate max-w-full px-0.5 ${isActive ? 'font-extrabold text-ink' : 'font-semibold'}`}>
                    {short}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
