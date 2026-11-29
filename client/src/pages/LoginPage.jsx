import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, GraduationCap, ShieldCheck, Sparkles, UserCheck, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { metaApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import ThemeLangControls from '../components/ThemeLangControls';
import { Button, Card, Pill } from '../components/UI';

const DEMO_ACCOUNTS = [
  {
    role: 'Student',
    email: 'student@campus.edu',
    password: 'Password123!',
    tag: 'CSE · First Responder',
    desc: 'Join SOS cleanups, flip dorm gear, chase the +25% combo & convert CP → ACP.',
    icon: GraduationCap,
    tone: 'eco',
  },
  {
    role: 'Branch Incharge',
    email: 'incharge@campus.edu',
    password: 'Password123!',
    tag: 'CSE Console',
    desc: 'Co-sign before/after proof, verify charity kits, flag fakes & call branch SOS.',
    icon: UserCheck,
    tone: 'hot',
  },
  {
    role: 'Campus Admin',
    email: 'admin@campus.edu',
    password: 'Password123!',
    tag: 'Control Room',
    desc: 'Tune multipliers & ACP caps, feature Drop of the Day, hand over NGO batches & audit HMAC ledger.',
    icon: ShieldCheck,
    tone: 'ink',
  },
];

const DEFAULT_BRANCHES = ['CSE', 'ECE', 'ME', 'CE', 'EEE', 'BBA'];

export default function LoginPage() {
  const { login, register, meta } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branch, setBranch] = useState('CSE');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(null);
  const [apiStatus, setApiStatus] = useState('checking'); // checking | online | offline

  useEffect(() => {
    let alive = true;
    metaApi
      .health()
      .then(() => alive && setApiStatus('online'))
      .catch(() => alive && setApiStatus('offline'));
    return () => {
      alive = false;
    };
  }, []);

  const branches = meta?.branches?.map((b) => b.code) || DEFAULT_BRANCHES;

  async function handleDemo(acc) {
    setDemoBusy(acc.email);
    try {
      const user = await login(acc.email, acc.password);
      toast.celebrate(`Welcome back, ${user.name.split(' ')[0]}!`, `Logged in as ${acc.role} — let's keep campus spotless.`);
      navigate('/');
    } catch (err) {
      toast.error('Demo login failed', apiError(err));
    } finally {
      setDemoBusy(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({ name, email, password, branch });
      toast.celebrate(
        mode === 'login' ? `Back in the loop, ${user.name.split(' ')[0]}!` : `Welcome to ReLoop, ${user.name.split(' ')[0]}!`,
        mode === 'register' ? '+50 CP welcome bonus dropped into your wallet.' : 'Your eco-dashboard is ready.',
      );
      navigate('/');
    } catch (err) {
      toast.error(mode === 'login' ? 'Sign in failed' : 'Sign up failed', apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-3.5 sm:p-6 gap-3">
      {/* Top Floating Status + Theme & Language Controls */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-2">
        <Pill tone={apiStatus === 'online' ? 'eco' : apiStatus === 'offline' ? 'urgent' : 'neutral'}>
          <span
            className={`w-2 h-2 rounded-full ${
              apiStatus === 'online' ? 'bg-eco' : apiStatus === 'offline' ? 'bg-urgent animate-pulse' : 'bg-muted animate-pulse'
            }`}
          />
          {apiStatus === 'online' ? 'API Connected' : apiStatus === 'offline' ? 'Backend Offline (start /server)' : 'Connecting...'}
        </Pill>
        <ThemeLangControls />
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Left Hero Bento Card */}
        <Card className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between bg-gradient-to-br from-white via-white to-eco-soft/50 relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-lime/20 blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Pill tone="eco">
                <Sparkles className="w-3.5 h-3.5" /> {t('heroPill')}
              </Pill>
              <Pill tone="lime">{t('heroLedgerPill')}</Pill>
            </div>

            <div className="mt-4 sm:mt-6 flex items-center gap-3.5 sm:gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-eco-soft border border-eco/20 flex items-center justify-center shrink-0">
                <Mascot mood="happy" size={62} float />
              </div>
              <div>
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-ink">
                  ReLoop<span className="text-eco">.</span> {t('brandSub')}
                </h1>
                <p className="text-xs sm:text-sm text-muted mt-1 leading-snug">
                  {t('heroTagline')}
                </p>
              </div>
            </div>

            {/* Quick feature pills */}
            <div className="mt-4 sm:mt-6 flex sm:grid sm:grid-cols-3 gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { emoji: '🚨', label: t('featSos'), sub: t('featSosSub') },
                { emoji: '🛍️', label: t('featStore'), sub: t('featStoreSub') },
                { emoji: '♻️', label: t('featCombo'), sub: t('featComboSub') },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-canvas border border-line p-2.5 sm:p-3 shrink-0 min-w-[140px] sm:min-w-0">
                  <span className="text-base sm:text-lg">{item.emoji}</span>
                  <p className="text-xs font-bold text-ink mt-0.5 sm:mt-1">{item.label}</p>
                  <p className="text-[11px] text-muted">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 1-Click Demo Role Switcher */}
          <div className="mt-5 sm:mt-7 pt-5 sm:pt-6 border-t border-line">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-ink flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-hot" /> {t('demoTitle')}
              </span>
              <span className="text-[11px] text-muted">{t('demoSub')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={Boolean(demoBusy)}
                    onClick={() => handleDemo(acc)}
                    className="group text-left p-3.5 rounded-2xl bg-white border border-line hover:border-eco hover:shadow-md transition-all cursor-pointer disabled:opacity-60 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <Pill tone={acc.tone} className="!px-2 !py-0.5 !text-[10px]">
                          <Icon className="w-3 h-3" /> {acc.role}
                        </Pill>
                        <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-eco group-hover:translate-x-0.5 transition-all" />
                      </div>
                      <p className="text-[11px] font-bold text-ink mt-2">{acc.tag}</p>
                      <p className="text-[11px] text-muted mt-0.5 leading-snug">{acc.desc}</p>
                    </div>
                    <p className="text-[10px] font-mono text-eco-dark mt-2.5 truncate">
                      {demoBusy === acc.email ? 'Logging in...' : acc.email}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        {/* Right Standard Auth Card */}
        <Card className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex p-1 rounded-2xl bg-canvas border border-line mb-6">
            {['login', 'register'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  mode === tab ? 'bg-white text-ink shadow-xs border border-line' : 'text-muted hover:text-ink'
                }`}
              >
                {tab === 'login' ? t('signIn') : t('createAccount')}
              </button>
            ))}
          </div>

          <h2 className="text-xl font-extrabold text-ink">
            {mode === 'login' ? t('dropBackIn') : t('joinLoop')}
          </h2>
          <p className="text-xs text-muted mt-1">
            {mode === 'login' ? t('loginHint') : t('registerHint')}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">{t('fullName')}</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maya Krishnan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 text-sm focus:outline-none focus:border-eco focus:bg-white transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">{t('campusEmail')}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 text-sm focus:outline-none focus:border-eco focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">{t('password')}</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '8+ characters' : '••••••••'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 text-sm focus:outline-none focus:border-eco focus:bg-white transition-colors"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-ink mb-1.5">{t('branch')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {branches.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setBranch(code)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        branch === code
                          ? 'bg-eco text-white border-eco'
                          : 'bg-canvas text-ink border-line hover:border-eco/40'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button type="submit" size="lg" disabled={busy} className="w-full mt-2">
              {busy ? '...' : mode === 'login' ? t('signInBtn') : t('signUpBtn')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-5 text-[11px] text-center text-muted">
            {t('demoPwdHint')} <code className="px-1.5 py-0.5 rounded bg-canvas border border-line font-semibold text-ink">Password123!</code>
          </p>
        </Card>
      </div>
    </div>
  );
}
