import { useState } from 'react';
import { Check, Copy, QrCode, ShieldCheck } from 'lucide-react';
import { Modal, Pill, Button, timeAgo } from './UI';

/** Deterministic 21x21 QR-style SVG matrix seeded from the signed HMAC payload. */
function QrSvg({ payload = '' }) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) => {
    const inBox = (br, bc) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
    if (inBox(0, 0) || inBox(0, size - 7) || inBox(size - 7, 0)) {
      const lr = r < 7 ? r : r - (size - 7);
      const lc = c < 7 ? c : c - (size - 7);
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return 1;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return 1;
      return 0;
    }
    return null;
  };

  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const f = isFinder(r, c);
      let dark = false;
      if (f !== null) {
        dark = f === 1;
      } else if (r >= 8 && r <= 12 && c >= 8 && c <= 12) {
        dark = false; // center emblem window
      } else {
        const bit = Math.imul(hash ^ (r * 37 + c * 17), 2654435761) >>> 28;
        dark = (bit + payload.charCodeAt((r * size + c) % Math.max(1, payload.length))) % 2 === 0;
      }
      if (dark) cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" rx="0.18" fill="#111827" />);
    }
  }

  return (
    <svg viewBox="0 0 25 25" className="w-48 h-48 mx-auto rounded-2xl bg-white p-2 border border-line shadow-sm">
      <rect width="25" height="25" fill="#FFFFFF" />
      {cells}
      <circle cx="12.5" cy="12.5" r="2.2" fill="#DCFCE7" stroke="#16A34A" strokeWidth="0.35" />
      <text x="12.5" y="13.5" textAnchor="middle" fontSize="2.5">🌱</text>
    </svg>
  );
}

export default function QrPassModal({ open, onClose, report, user }) {
  const [copied, setCopied] = useState(false);
  const pass = report?.myCheckInPass;
  if (!open || !report || !pass) return null;

  const copyCode = () => {
    navigator.clipboard?.writeText(pass.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your Event Check-In QR Pass 🎫"
      subtitle="Show this pass to your organizer or Branch Incharge on-site to verify attendance."
    >
      <div className="space-y-4 text-center">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Pill tone={pass.checkedInAt ? 'eco' : 'hot'}>
            {pass.checkedInAt ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" /> Verified On-Site ({timeAgo(pass.checkedInAt)})
              </>
            ) : (
              <>
                <QrCode className="w-3.5 h-3.5" /> Ready for On-Site Scan
              </>
            )}
          </Pill>
          <Pill tone="neutral">{report.zone}</Pill>
        </div>

        <div className="p-5 rounded-3xl bg-gradient-to-b from-eco-soft/50 to-canvas border border-eco/25 space-y-3">
          <QrSvg payload={pass.qrPayload} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Signed Check-In Code</p>
            <div className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-line">
              <span className="font-mono text-lg font-extrabold tracking-widest text-ink">{pass.code}</span>
              <button
                type="button"
                onClick={copyCode}
                className="p-1.5 rounded-lg text-muted hover:text-eco cursor-pointer"
                title="Copy code"
              >
                {copied ? <Check className="w-4 h-4 text-eco" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <p className="text-xs font-bold text-ink">
            {user?.name} · {user?.branch || 'Campus'}
          </p>
          <p className="text-[11px] text-muted">{report.title}</p>
        </div>

        <div className="p-3 rounded-2xl bg-canvas border border-line text-left text-[11px] text-muted space-y-1">
          <p className="font-bold text-ink">🛡️ Why this keeps ReLoop 100% fair:</p>
          <p>• Your pass is cryptographically tied to your account + this exact cleanup spot.</p>
          <p>• Points are calculated strictly by campus formula — Incharges can only confirm attendance & before/after proof, never pick custom CP amounts.</p>
        </div>

        <Button onClick={onClose} className="w-full">Done</Button>
      </div>
    </Modal>
  );
}
