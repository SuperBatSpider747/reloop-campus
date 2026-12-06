import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  Building2,
  CheckCheck,
  Flame,
  Gift,
  HelpCircle,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Recycle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrefs } from '../context/PreferencesContext';
import { preloadRoute } from '../routes/preload';
import Mascot from './Mascot';
import ThemeLangControls from './ThemeLangControls';
import CommandPalette from './CommandPalette';
import LoopieGuide from './LoopieGuide';
import { AvatarSticker, Pill, ProgressBar, timeAgo } from './UI';

export default function AppShell({ children }) {
  const { user, meta, logout, notifications, unreadCount, markRead, markAllRead, refreshNotifications } = useAuth();
  const { t } = usePrefs();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('reloop_sidebar') === '1');
  const [bellOpen, setBellOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const bellRef = useRef(null);

  useEffect(() => {
    const goOff = () => setOffline(true);
    const goOn = () => setOffline(false);
    window.addEventListener('offline', goOff);
    window.addEventListener('online', goOn);
    return () => {
      window.removeEventListener('offline', goOff);
      window.removeEventListener('online', goOn);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('reloop_sidebar', collapsed ? '1' : '0');
  }, [collapsed]);

  // Smooth scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

  const coreLinks = [
    { to: '/', label: isAdmin ? t('navControlRoom') : isIncharge ? t('navBranchHub') : t('navHub'), short: t('navHub'), icon: LayoutGrid, end: true },
    { to: '/waste', label: t('navWaste'), short: t('navWasteShort'), icon: Recycle },
    { to: '/squads', label: 'Cleanup Squads', short: 'Squads', icon: Users },
    { to: '/store', label: t('navStore'), short: t('navStoreShort'), icon: ShoppingBag },
    { to: '/charity', label: t('navCharity'), short: t('navCharityShort'), icon: Gift },
  ];

  const arenaLinks = [
    ...(isStudent ? [{ to: '/badges', label: 'Badge Garden 🌿', short: 'Badges', icon: Award }] : []),
    { to: '/forum', label: 'Eco Lounge', short: 'Lounge', icon: MessageCircle },
    { to: '/leaderboard', label: t('navRanks'), short: t('navRanksShort'), icon: Trophy },
    ...(!isAdmin ? [{ to: '/support', label: 'Contact Admin', short: 'Support', icon: LifeBuoy }] : []),
    { to: '/help', label: 'Help & Guide', short: 'Help', icon: HelpCircle },
    ...(isAdmin ? [{ to: '/branch', label: t('navBranchView'), short: t('navBranchShort'), icon: Building2 }] : []),
  ];

  const allLinks = [...coreLinks, ...arenaLinks];
  const mobileDockLinks = [
    coreLinks[0],
    coreLinks[1],
    coreLinks[2],
    coreLinks[3],
    arenaLinks[0],
    arenaLinks[1],
  ];
  const currentRoute = allLinks.find((l) => (l.end ? location.pathname === l.to : location.pathname.startsWith(l.to))) || allLinks[0];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop Collapsible Bento Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-line bg-card/95 backdrop-blur-md transition-[width] duration-200 z-30 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Brand Row */}
        <div className={`h-16 px-3.5 flex items-center border-b border-line ${collapsed ? 'justify-center' : 'justify-start'}`}>
          <NavLink to="/" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-10 h-10 rounded-2xl bg-eco-soft border border-eco/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Mascot mood={doublePts ? 'celebrate' : 'happy'} size={34} />
            </div>
            {!collapsed && (
              <div className="leading-tight truncate">
                <span className="font-extrabold text-base tracking-tight text-ink block">
                  ReLoop<span className="text-eco">.</span>
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted block">{t('brandSub')}</span>
              </div>
            )}
          </NavLink>
        </div>

        {/* Grouped Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">🌱 Core Loop</p>
            )}
            {coreLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onMouseEnter={() => preloadRoute(to, user.role)}
                onFocus={() => preloadRoute(to, user.role)}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `flex items-center ${collapsed ? 'justify-center px-0' : 'px-3'} gap-2.5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-ink text-white shadow-xs'
                      : 'text-muted hover:text-ink hover:bg-canvas'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>

          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">🪴 Arena &amp; Garden</p>
            )}
            {arenaLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onMouseEnter={() => preloadRoute(to, user.role)}
                onFocus={() => preloadRoute(to, user.role)}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `flex items-center ${collapsed ? 'justify-center px-0' : 'px-3'} gap-2.5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-ink text-white shadow-xs'
                      : 'text-muted hover:text-ink hover:bg-canvas'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>

          {/* Student Weekly Combo Mini-Card in Sidebar */}
          {isStudent && !collapsed && (
            <div className="mx-1 p-3.5 rounded-2xl bg-gradient-to-br from-eco-soft/65 to-lime-soft/50 border border-eco/20 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-eco-dark">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Weekly Combo
                </span>
                <span className="tabular-nums">{comboDone ? '+25%!' : `${comboSteps}/3`}</span>
              </div>
              <ProgressBar value={comboSteps} max={3} height="h-2" />
              <p className="text-[10px] text-muted leading-snug">
                {comboDone ? 'Boost active on all CP until Sunday!' : 'Cleanup + Store + Charity = +25% CP'}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Profile Bento Card */}
        <div className="p-2.5 border-t border-line">
          <div className={`p-2.5 rounded-2xl bg-canvas border border-line flex items-center ${collapsed ? 'justify-center' : 'justify-between'} gap-2`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <AvatarSticker name={user.name} color={user.branchInfo?.color || '#16A34A'} size="sm" />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-ink truncate">{user.name}</p>
                  <p className="text-[10px] font-semibold text-muted truncate">
                    {isAdmin ? 'Campus Admin' : isIncharge ? `${user.branch} Incharge` : user.auraTitle}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={handleLogout}
                title={t('logout')}
                className="p-1.5 rounded-xl text-muted hover:text-urgent hover:bg-urgent-soft/50 transition-colors cursor-pointer shrink-0"
                aria-label={t('logout')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Glass Top Header */}
        <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md border-b border-line">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2.5">
            {/* Mobile Brand / Desktop Page Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <NavLink to="/" className="lg:hidden flex items-center gap-2 shrink-0">
                <div className="w-9 h-9 rounded-2xl bg-eco-soft border border-eco/20 flex items-center justify-center">
                  <Mascot mood={doublePts ? 'celebrate' : 'happy'} size={30} />
                </div>
                <span className="font-extrabold text-sm tracking-tight text-ink">
                  ReLoop<span className="text-eco">.</span>
                </span>
              </NavLink>

              <div className="hidden lg:flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => !c)}
                  className="w-9 h-9 rounded-xl border border-line bg-white hover:border-eco/50 text-muted hover:text-eco flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-label="Toggle sidebar"
                >
                  {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                </button>
                <h2 className="text-sm font-extrabold text-ink truncate">{currentRoute?.label}</h2>
                {doublePts && (
                  <Pill tone="hot" className="animate-pulse">
                    <Zap className="w-3 h-3" /> {t('doublePtsLive')}
                  </Pill>
                )}
              </div>
            </div>

            {/* Quick Jump Command Search Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:flex items-center justify-between gap-3 w-60 xl:w-72 px-3 py-1.5 rounded-xl bg-white border border-line hover:border-eco/45 text-xs text-muted transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-eco" />
                Quick jump...
              </span>
              <kbd className="px-1.5 py-0.5 rounded-md bg-canvas border border-line text-[10px] font-bold text-ink">Ctrl K</kbd>
            </button>

            {/* Right Controls */}
            <div className="flex items-center gap-1.5">
              {isStudent && (
                <div className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-eco text-white text-xs font-extrabold tabular-nums shadow-[var(--shadow-pop)]">
                  <Flame className="w-3.5 h-3.5 fill-lime text-lime" />
                  {user.cpBalance.toLocaleString()} <span className="hidden sm:inline">CP</span>
                </div>
              )}

              {!isStudent && (
                <Pill tone={isAdmin ? 'ink' : 'hot'} className="hidden sm:inline-flex text-[11px]">
                  {isAdmin && <ShieldCheck className="w-3.5 h-3.5" />}
                  {isAdmin ? 'Admin' : `${user.branch} Incharge`}
                </Pill>
              )}

              <ThemeLangControls compact />

              <NavLink
                to="/help"
                onMouseEnter={() => preloadRoute('/help', user.role)}
                title="Help & Role Guide"
                aria-label="Help and Guide"
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-line hover:border-eco/50 text-ink transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-eco" />
              </NavLink>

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
                className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-line hover:border-urgent/40 hover:text-urgent text-muted transition-colors cursor-pointer"
                aria-label={t('logout')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {user?.isDemo && (
            <div className="bg-eco-soft border-b border-eco/25 text-ink text-[11px] font-bold py-1.5 px-3.5 flex items-center justify-center gap-2 flex-wrap">
              <span>👀 Demo Student Preview (Read-Only) — browsing safely without altering live campus data.</span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-0.5 rounded-full bg-eco text-white text-[10px] font-extrabold hover:bg-eco-dark cursor-pointer"
              >
                Sign In / Create Account
              </button>
            </div>
          )}
          {doublePts && (
            <div className="lg:hidden bg-gradient-to-r from-hot to-amber-500 text-white text-[11px] font-extrabold text-center py-1 px-3 flex items-center justify-center gap-1.5">
              <Zap className="w-3.5 h-3.5 fill-white" /> {t('doublePtsBanner')}
            </div>
          )}
          {offline && (
            <div className="bg-urgent text-white text-[11px] font-bold text-center py-1 px-3 flex items-center justify-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5" /> You appear to be offline — changes will resume once reconnected.
            </div>
          )}
        </header>

        {/* Page Body */}
        <main key={location.pathname} className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 pb-24 lg:py-6 animate-fade-up">
          {children}
        </main>
      </div>

      {/* Mobile Native Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-line shadow-[0_-4px_24px_rgb(17_24_39/0.06)] pb-safe"
      >
        <div
          className="grid items-center px-1 pt-1.5"
          style={{ gridTemplateColumns: `repeat(${mobileDockLinks.length}, minmax(0, 1fr))` }}
        >
          {mobileDockLinks.map(({ to, short, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onTouchStart={() => preloadRoute(to, user.role)}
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

      {/* Ctrl+K Command Palette & Duolingo-style Loopie Guide */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <LoopieGuide />
    </div>
  );
}
