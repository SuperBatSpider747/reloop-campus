import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, GraduationCap, Lock, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { metaApi } from '../api/endpoints';
import { apiError } from '../api/client';
import Mascot from '../components/Mascot';
import ThemeLangControls from '../components/ThemeLangControls';
import { Button, Card, Pill } from '../components/UI';

const DEFAULT_BRANCHES = ['CSE', 'ECE', 'ME', 'CE', 'EEE', 'BBA'];

export default function LoginPage() {
  const { login, loginDemoStudent, register, meta } = useAuth();
  const { t } = usePrefs();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('student'); // student | staff | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branch, setBranch] = useState('CSE');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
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

  async function handleStudentDemoPreview() {
    setDemoBusy(true);
    try {
      await loginDemoStudent();
      toast.info(
        'Demo Student Preview (Read-Only) 👀',
        'Explore every student page safely — live campus data cannot be altered in preview mode.',
      );
      navigate('/');
    } catch (err) {
      toast.error('Preview unavailable', apiError(err));
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const user =
        mode === 'register'
          ? await register({ name, email, password, branch })
          : await login(email, password);
      toast.celebrate(
        mode === 'register'
          ? `Welcome to ReLoop, ${user.name.split(' ')[0]}!`
          : `Back in the loop, ${user.name.split(' ')[0]}!`,
        mode === 'register' ? '+50 CP welcome bonus dropped into your wallet.' : 'Your eco-dashboard is ready.',
      );
      navigate('/');
    } catch (err) {
      toast.error(mode === 'register' ? 'Sign up failed' : 'Sign in failed', apiError(err));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas text-ink placeholder:text-muted text-sm focus:outline-none focus:border-eco focus:bg-white transition-colors';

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

          {/* Safe Read-Only Student Demo + Staff Security Notice */}
          <div className="mt-5 sm:mt-7 pt-5 sm:pt-6 border-t border-line space-y-3">
            <div className="rounded-2xl bg-white border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Pill tone="eco" className="!px-2 !py-0.5 !text-[10px]">
                    <Eye className="w-3 h-3" /> Read-Only Sandbox
                  </Pill>
                  <span className="text-[11px] font-bold text-ink">Generic Student Preview</span>
                </div>
                <p className="text-xs text-muted mt-1.5 leading-snug">
                  Tour the live Student Hub, Squads, Recycle Store, Turf Map &amp; Charity Drive without altering any campus data.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={demoBusy}
                onClick={handleStudentDemoPreview}
                className="shrink-0"
              >
                <GraduationCap className="w-4 h-4" />
                {demoBusy ? 'Opening...' : 'Try Student Demo'}
              </Button>
            </div>

            <div className="rounded-2xl bg-canvas/90 border border-line px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-muted">
                <Lock className="w-3.5 h-3.5 text-hot shrink-0" />
                <span>
                  <strong className="text-ink">Branch Incharge &amp; Campus Admin</strong> portals require verified credentials (no unauthenticated access).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMode('staff')}
                className="text-xs font-bold text-eco hover:underline cursor-pointer shrink-0"
              >
                Open Staff Portal →
              </button>
            </div>
          </div>
        </Card>

        {/* Right Verified Auth Card */}
        <Card className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-center">
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-canvas border border-line mb-6 gap-1">
            {[
              { id: 'student', label: 'Student', icon: GraduationCap },
              { id: 'staff', label: 'Staff / Admin', icon: ShieldCheck },
              { id: 'register', label: 'Sign Up', icon: UserCheck },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`py-2 px-2 text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1 ${
                  mode === id ? 'bg-white text-ink shadow-xs border border-line' : 'text-muted hover:text-ink'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <h2 className="text-xl font-extrabold text-ink">
            {mode === 'student'
              ? t('dropBackIn')
              : mode === 'staff'
                ? 'Verified Staff & Admin Portal 🛡️'
                : t('joinLoop')}
          </h2>
          <p className="text-xs text-muted mt-1">
            {mode === 'student'
              ? 'Sign in with your campus student email and password.'
              : mode === 'staff'
                ? 'Restricted to verified Branch Incharges & Campus Administrators. All sign-ins are audited.'
                : t('registerHint')}
          </p>

          {mode === 'staff' && (
            <div className="mt-3.5 rounded-xl bg-hot-soft/50 border border-hot/25 px-3 py-2 text-[11px] text-ink flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-hot shrink-0" />
              <span>Sensitive logs, verification queues &amp; ledger controls unlock only after verified authentication.</span>
            </div>
          )}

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
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">
                {mode === 'staff' ? 'Verified Staff / Admin Email' : t('campusEmail')}
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'staff' ? 'staff@campus.edu' : 'you@campus.edu'}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1.5">{t('password')}</label>
              <input
                type="password"
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '8+ characters' : 'Enter your password'}
                className={inputClass}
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
              {busy
                ? 'Verifying...'
                : mode === 'register'
                  ? t('signUpBtn')
                  : mode === 'staff'
                    ? 'Verify & Enter Staff Portal'
                    : t('signInBtn')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
