import { useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Mascot from '../components/Mascot';
import { resetAllThoughtNotes } from '../components/ThoughtNote';
import { Button, Card, Pill } from '../components/UI';

const ROLE_GUIDES = {
  student: {
    label: 'Student Guide',
    emoji: '🌱',
    icon: GraduationCap,
    summary: 'Your complete loop for earning Campus Points (CP), teaming up in squads, trading dorm gear safely, and converting eligible CP into official Activity Points (ACP).',
    steps: [
      {
        title: '1. Join an Existing Mixed-Branch Squad (/squads)',
        emoji: '🌻',
        body: 'Don’t sweep solo! Join any existing Cleanup Squad with open spots (up to 10 members, all branches mixed) or start your own. Cleaning with 2+ squadmates unlocks a +15% Team Synergy CP boost and levels your squad up!',
      },
      {
        title: '2. Spot Waste, Admin Approval & QR Pass (/waste)',
        emoji: '🎫',
        body: 'Upload a before-photo of campus litter. New student spot reports are reviewed by Campus Admin first before going live to students & branch incharges. Once approved, lock in to receive your signed Event Check-In QR Pass (RLP-XXXXXX), show it on-site, and upload your after-photo!',
      },
      {
        title: '3. Trade Safely in the Recycle Store (/store)',
        emoji: '🛍️',
        body: 'List unused books, electronics, or dorm gear. Below-average listings auto-earn a "Steal Deal" badge and trigger Wishlist Pings. Claiming locks your CP safely in Escrow until you meet on campus and exchange the 6-digit Handover Code.',
      },
      {
        title: '4. Donate & Trigger 24h Campus Double-Points (/charity)',
        emoji: '🎁',
        body: 'Log clean clothes or sealed food at the campus eco desk. Every verified kit fills the Campus Milestone Meter (e.g. 42/50) — hitting 50 kits launches a 24-hour 2x CP event for everyone!',
      },
      {
        title: '5. Complete the Weekly Circular Combo & Convert to ACP (/)',
        emoji: '♻️',
        body: 'Do 1 verified Cleanup + 1 Store Listing + 1 verified Charity Drop in the same week for a +25% CP boost! Convert eligible CP (100 CP = 1 ACP) via the ACP Fuel Gauge, and watch your Blooming Badge Garden grow.',
      },
      {
        title: '6. Send Official Queries or Complaints Privately (/support)',
        emoji: '📩',
        body: 'Need to report unfairness, dispute a CP/ACP credit, or request campus supplies officially? Use Contact Admin (/support) instead of posting publicly — only you and Campus Admin see it, and you get notified on reply!',
      },
    ],
  },
  incharge: {
    label: 'Branch Incharge Guide',
    emoji: '🛡️',
    icon: UserCheck,
    summary: 'You keep cleanups and charity drops authentic, verify on-site attendance with QR passes, and rally your branch — with built-in anti-bias guardrails so scoring stays 100% fair.',
    steps: [
      {
        title: '1. Verify Physical Attendance via QR Check-In (/branch)',
        emoji: '📱',
        body: 'When volunteers show up at a waste spot, ask for their signed Check-In Code (RLP-XXXXXX) or QR Pass and submit it in the Verification Queue to stamp them "Verified On-Site".',
      },
      {
        title: '2. Co-Sign Before/After Proofs (Formula-Locked Fairness)',
        emoji: '⚖️',
        body: 'Inspect the interactive Before/After slider and tap "Approve & Credit CP". You never type custom CP numbers — the server strictly computes CP from campus formulas (Low 20, Medium 40, Urgent 80 × live boosts), and you can never verify a report you filed or joined yourself.',
      },
      {
        title: '3. Verify Charity Drops at the Desk',
        emoji: '📦',
        body: 'Check incoming clothes/sealed food at the committee table. Approving credits formula CP to the student and automatically nudges the Campus Milestone Meter toward 24h Double-Points.',
      },
      {
        title: '4. Trigger Branch SOS (1 Active Timer at a Time) & Flag Duplicates',
        emoji: '🚨',
        body: 'Escalate an approved urgent hazard into a 60-min 2x SOS call to ping volunteers — once an SOS timer is active, a new SOS cannot be triggered until the countdown finishes. You can also flag suspicious/duplicate posts straight to Admin moderation.',
      },
    ],
  },
  admin: {
    label: 'Campus Admin Guide',
    emoji: '👑',
    icon: ShieldCheck,
    summary: 'Full governance over the circular economy: monitor real-time logins & website health, tune formulas transparently, dispatch NGO charity batches, and verify cryptographic ledger integrity.',
    steps: [
      {
        title: '1. Monitor & Logins Telemetry (Control Room → Tab 1)',
        emoji: '📡',
        body: 'Track active online sessions, 24h/7d login success vs. failed login alerts, device/browser shares, API latency, top endpoints, and export full user telemetry as CSV — plus Suspend/Reactivate accounts in 1 click.',
      },
      {
        title: '2. Economy Rule Tuner',
        emoji: '🎛️',
        body: 'Adjust global CP multipliers, SOS window/max responders, ACP conversion rates/semester caps, and the Charity Milestone target. Every rule edit is logged with timestamp & admin attribution.',
      },
      {
        title: '3. Feature Drop of the Day & Moderate Flagged Posts',
        emoji: '⭐',
        body: 'Pick any available Recycle Store listing as the 24h Drop of the Day (active volunteers automatically receive early access + 15% off), and Restore or Remove reports flagged by Branch Incharges.',
      },
      {
        title: '4. NGO Charity Batches & Handover Receipts',
        emoji: '🚚',
        body: 'Bundle verified charity drops into traceable NGO shipments (e.g. Goonj, Robin Hood Army) and mark Handed Over — notifying every student donor that their kit reached people in need.',
      },
      {
        title: '5. Cryptographic Immutable Ledger Verification',
        emoji: '🔐',
        body: 'Every CP credit/debit is HMAC-SHA256 signed and strictly sequential. Click "Verify HMAC Chain & Reconcile" anytime to prove zero tampering and zero balance drift.',
      },
    ],
  },
};

const FAQ = [
  {
    q: 'Can a Branch Incharge unfairly give extra points to their friends?',
    a: 'No! Branch Incharges cannot enter or edit point numbers — CP is strictly calculated by the server’s immutable formula. Incharges also cannot earn CP or verify their own reports, and every single approval is stamped with their ID in the Admin’s HMAC-signed audit ledger.',
  },
  {
    q: 'How does the campus know I actually showed up to a cleanup?',
    a: 'The moment you lock into a cleanup, ReLoop mints a unique HMAC-signed Event Check-In QR Pass (RLP-XXXXXX) tied to your account and that report. Showing it on-site stamps your verified attendance before proof is approved.',
  },
  {
    q: 'Why can’t Recycle Store sale CP be converted into Activity Points (ACP)?',
    a: 'Anti-gaming protection! Only CP earned from verified campus impact (cleanups, waste spots, charity drops, combos, streaks) counts as ACP-eligible. Store CP stays 100% spendable for buying items in the Recycle Store.',
  },
  {
    q: 'Do Cleanup Squads divide branches?',
    a: 'Not at all! Cleanup Squads are cross-branch by design — CSE, ECE, ME, CE, EEE, and BBA students can join the same squad, earn a +15% Team Synergy boost together, and share shoutouts in the Eco Lounge.',
  },
];

export default function HelpPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [roleTab, setRoleTab] = useState(user?.role || 'student');
  const guide = ROLE_GUIDES[roleTab] || ROLE_GUIDES.student;

  const handleResetTips = () => {
    resetAllThoughtNotes();
    toast.success('Quick tips restored! 🌱', 'Helpful thought-notes will show again across all pages.');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card className="p-5 sm:p-6 bg-gradient-to-br from-eco-soft/55 via-white to-lime-soft/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot mood="happy" size={64} float className="shrink-0" />
          <div>
            <Pill tone="eco"><BookOpen className="w-3.5 h-3.5" /> Interactive Campus Handbook</Pill>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-1.5">How ReLoop Campus Works 🌸</h1>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Switch between Student, Branch Incharge, and Admin guides to understand every role, fairness rule & verification step.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={handleResetTips} className="shrink-0">
          <RotateCcw className="w-3.5 h-3.5" /> Show All Quick Tips Again
        </Button>
      </Card>

      {/* Role Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(ROLE_GUIDES).map(([key, g]) => {
          const Icon = g.icon;
          const active = roleTab === key;
          const isMine = user?.role === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setRoleTab(key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                active ? 'bg-ink text-white border-ink shadow-xs' : 'bg-white text-muted border-line hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{g.label}</span>
              {isMine && <span className="px-1.5 py-0.5 rounded-full bg-eco text-white text-[10px]">You</span>}
            </button>
          );
        })}
      </div>

      {/* Selected Role Walkthrough */}
      <Card className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <span className="text-3xl">{guide.emoji}</span>
          <div>
            <h2 className="text-lg font-extrabold text-ink">{guide.label}</h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5 leading-relaxed">{guide.summary}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guide.steps.map((step) => (
            <div key={step.title} className="p-4 rounded-2xl bg-canvas border border-line space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-lg">{step.emoji}</span>
                <h3 className="text-sm font-extrabold text-ink">{step.title}</h3>
              </div>
              <p className="text-xs text-muted leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Fairness & Verification FAQ */}
      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-extrabold text-ink flex items-center gap-2">
          <QrCode className="w-4 h-4 text-eco" /> Fairness, QR Proof & Anti-Gaming FAQ
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQ.map((item) => (
            <div key={item.q} className="p-4 rounded-2xl bg-canvas border border-line space-y-1.5">
              <p className="text-xs font-extrabold text-ink flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-eco shrink-0 mt-0.5" /> {item.q}
              </p>
              <p className="text-xs text-muted leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
