import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, LifeBuoy, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Mascot from './Mascot';
import { Button, Pill } from './UI';

const TOURS = {
  student: [
    { mood: 'happy', title: 'Welcome to ReLoop! 🌱', body: 'Every eco-move earns Campus Points (CP) in one unified wallet — cleanups, dorm gear trades, and charity kits all connect here.', route: '/', cta: 'Go to Hub' },
    { mood: 'celebrate', title: 'Join a Mixed-Branch Squad 🌻', body: 'Up to 10 students from ANY branch can team up in a Cleanup Squad. Sweeping together unlocks +15% Squad Synergy CP!', route: '/squads', cta: 'Browse Squads' },
    { mood: 'urgent', title: 'SOS Bounties & QR Proof 🎫', body: 'Lock into a 60-min SOS hazard for 2x CP! You get a signed Event Check-In QR Pass (RLP-XXXXXX) to prove on-site attendance fairly.', route: '/waste', cta: 'Open SOS & Cleanups' },
    { mood: 'cool', title: 'Recycle Store & Escrow 🛍️', body: 'Snag below-average Steal Deals or list unused gear. Escrow holds CP safely until you exchange the 6-digit handover code on campus.', route: '/store', cta: 'Visit Store' },
    { mood: 'celebrate', title: 'Convert CP → ACP & Bloom 🌸', body: 'Finish the Weekly Circular Combo (+25% CP), convert eligible CP into official Activity Points, and bloom your Badge Garden!', route: '/', cta: 'Open Fuel Gauge' },
  ],
  incharge: [
    { mood: 'happy', title: 'Branch Incharge Hub 🛡️', body: 'You verify cleanups & charity drops for your branch. Points are strictly formula-locked by the server — zero bias or guesswork!', route: '/', cta: 'Open Branch Console' },
    { mood: 'cool', title: 'Scan Volunteer QR Passes 🎫', body: 'Ask volunteers on-site for their RLP-XXXXXX Check-In Code and enter it in the Verification Queue to stamp verified attendance.', route: '/', cta: 'Check Verification Queue' },
    { mood: 'urgent', title: 'Trigger SOS & Flag Fakes 🚨', body: 'Escalate urgent hazards into a 60m 2x SOS call, or flag duplicate posts straight to Admin moderation.', route: '/waste', cta: 'View Waste Spots' },
    { mood: 'celebrate', title: 'Need Supplies or Help? 📩', body: 'Use the Official Admin Desk anytime to request gloves, bins, or report an issue privately to Campus Admin.', route: '/support', cta: 'Contact Admin' },
  ],
  admin: [
    { mood: 'cool', title: 'Live Monitor & Logins 📡', body: 'Track online sessions, 24h login/failure alerts, API latency, device share & export full user CSV telemetry in Tab 1.', route: '/', cta: 'Open Monitor' },
    { mood: 'happy', title: 'Official Query Inbox 📩', body: 'Students & Incharges can send private official queries, complaints, and requests — reply & resolve right inside Control Room.', route: '/', cta: 'Open Control Room' },
    { mood: 'celebrate', title: 'Rule Tuner & HMAC Ledger 🔐', body: 'Tune CP multipliers, ACP caps, feature Drop of the Day, dispatch NGO batches, and cryptographically verify the ledger.', route: '/', cta: 'Audit Economy' },
  ],
};

const PAGE_TIPS = {
  '/': 'Your home hub — check your progress, active tasks, and live stats.',
  '/waste': 'Tap "Lock In Now" to get your signed QR Pass, or slide Before/After Glow-Ups!',
  '/squads': 'Join any open mixed-branch squad (up to 10 members) to earn +15% Team Synergy CP!',
  '/store': 'Scroll the category pills with ‹ › arrows, save Wishlist Pings, and hunt Steal Deals.',
  '/charity': 'Every verified kit pushes the whole campus toward a 24h 2x Double-Points weekend!',
  '/forum': 'Chat openly with every branch, rally cleanup crews, or drop a shoutout!',
  '/leaderboard': 'Tap any zone on the map or below it to inspect standings — every branch helps campus bloom!',
  '/support': 'Send an official private complaint, CP dispute, or request directly to Campus Admin.',
  '/help': 'Explore the full role handbook & FAQ anytime.',
};

export default function LoopieGuide() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [bubbleHidden, setBubbleHidden] = useState(() => localStorage.getItem('reloop_loopie_bubble') === '1');

  if (!user) return null;

  const tour = TOURS[user.role] || TOURS.student;
  const current = tour[step % tour.length];
  const pageTip = PAGE_TIPS[location.pathname] || PAGE_TIPS['/'];

  const dismissBubble = (e) => {
    e.stopPropagation();
    localStorage.setItem('reloop_loopie_bubble', '1');
    setBubbleHidden(true);
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-3.5 lg:right-6 z-40 flex flex-col items-end gap-2.5">
      {/* Interactive Guide Card */}
      {open && (
        <div className="w-[min(calc(100vw-1.75rem),360px)] bg-card border border-eco/35 rounded-3xl shadow-2xl overflow-hidden animate-toast">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-eco-soft/80 via-card to-lime-soft/60 border-b border-line flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Mascot mood={current.mood} size={42} float />
              <div>
                <p className="text-xs font-extrabold text-ink flex items-center gap-1">
                  Loopie Guide <Sparkles className="w-3 h-3 text-eco" />
                </p>
                <p className="text-[10px] font-semibold text-muted capitalize">{user.role} interactive tour</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-xl text-muted hover:text-ink hover:bg-canvas cursor-pointer"
              aria-label="Close Loopie Guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Current Page Context Pill */}
          <div className="px-4 pt-3">
            <div className="p-2.5 rounded-2xl bg-canvas border border-line text-[11px] text-muted leading-snug">
              <span className="font-extrabold text-eco-dark">Right here: </span>
              {pageTip}
            </div>
          </div>

          {/* Tour Step Content */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Pill tone="eco" className="!text-[10px]">
                Step {(step % tour.length) + 1} of {tour.length}
              </Pill>
              <div className="flex gap-1">
                {tour.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStep(i)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      i === step % tour.length ? 'w-5 bg-eco' : 'w-1.5 bg-line'
                    }`}
                    aria-label={`Step ${i + 1}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-extrabold text-ink">{current.title}</h4>
              <p className="text-xs text-muted mt-1 leading-relaxed">{current.body}</p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStep((s) => (s - 1 + tour.length) % tour.length)}
                  aria-label="Previous step"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setStep((s) => (s + 1) % tour.length)}
                  aria-label="Next step"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  navigate(current.route);
                  setOpen(false);
                }}
              >
                {current.cta} <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Quick Footer Links */}
          <div className="px-4 py-2.5 bg-canvas/80 border-t border-line flex items-center justify-between gap-2 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                navigate('/help');
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 text-eco-dark hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" /> Full Guide
            </button>
            {user.role !== 'admin' && (
              <button
                type="button"
                onClick={() => {
                  navigate('/support');
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1 text-hot hover:underline cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5" /> Ask / Report to Admin
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Mascot Launcher + Speech Teaser */}
      <div className="flex items-center gap-2">
        {!open && !bubbleHidden && (
          <div
            onClick={() => {
              setBubbleHidden(true);
              localStorage.setItem('reloop_loopie_bubble', '1');
              setOpen(true);
            }}
            className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-card border border-eco/35 shadow-lg text-xs font-bold text-ink cursor-pointer hover:border-eco transition-all animate-toast"
          >
            <span>Need a tour? Tap Loopie! 🌱</span>
            <button
              type="button"
              onClick={dismissBubble}
              className="text-muted hover:text-ink p-0.5 cursor-pointer"
              aria-label="Hide bubble"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o);
            setBubbleHidden(true);
            localStorage.setItem('reloop_loopie_bubble', '1');
          }}
          className="w-14 h-14 rounded-full bg-gradient-to-br from-eco-soft via-card to-lime-soft border-2 border-eco shadow-[var(--shadow-pop)] flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
          title="Ask Loopie Guide"
          aria-label="Open Loopie Website Guide"
        >
          <Mascot mood={open ? 'celebrate' : 'happy'} size={44} />
        </button>
      </div>
    </div>
  );
}
