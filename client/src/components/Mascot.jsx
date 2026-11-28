/**
 * Loopie — ReLoop Campus's friendly sprout-bin sticker mascot.
 * mood: 'happy' | 'idle' | 'celebrate' | 'urgent' | 'cool'
 */
export default function Mascot({ mood = 'happy', size = 64, className = '', float = false }) {
  const isCelebrate = mood === 'celebrate';
  const isUrgent = mood === 'urgent';
  const isIdle = mood === 'idle';
  const isCool = mood === 'cool';

  const bodyFill = isUrgent ? '#FB923C' : '#22C55E';
  const bodyShade = isUrgent ? '#EA580C' : '#16A34A';
  const lidFill = isUrgent ? '#FDBA74' : '#84CC16';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${float ? 'animate-float' : ''} ${className}`}
      aria-label={`Loopie mascot (${mood})`}
    >
      {/* Soft ground shadow */}
      <ellipse cx="48" cy="87" rx="22" ry="4.5" fill="#111827" fillOpacity="0.08" />

      {/* Celebration sparkles */}
      {isCelebrate && (
        <g>
          <path d="M16 24l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5L16 24z" fill="#84CC16" />
          <path d="M81 20l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4z" fill="#F97316" />
          <circle cx="77" cy="40" r="3" fill="#16A34A" />
          <circle cx="19" cy="46" r="2.5" fill="#FACC15" />
        </g>
      )}

      {/* Urgent siren halo */}
      {isUrgent && (
        <g>
          <path d="M22 22l-5-4M74 22l5-4M48 8v-5" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {/* Sprout stem & two bouncy leaves */}
      <path d="M48 31V18" stroke="#15803D" strokeWidth="3.5" strokeLinecap="round" />
      <path
        d="M48 21C44 12 34 11 32 18C30 23 41 25 48 22Z"
        fill="#84CC16"
        stroke="#15803D"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M48 19C53 10 64 11 65 18C66 24 55 25 48 21Z"
        fill="#4ADE80"
        stroke="#15803D"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Bin lid */}
      <rect
        x="22"
        y="30"
        width="52"
        height="10"
        rx="5"
        fill={lidFill}
        stroke="#111827"
        strokeWidth="2.5"
        transform={isCelebrate ? 'rotate(-5 48 35)' : undefined}
      />
      <rect x="41" y="27" width="14" height="5" rx="2.5" fill="#15803D" />

      {/* Bin body */}
      <path
        d="M27 40H69L65 77C64.5 81 61 84 57 84H39C35 84 31.5 81 31 77L27 40Z"
        fill={bodyFill}
        stroke="#111827"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Subtle side highlight */}
      <path d="M33 46L35.5 76" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      <path d="M62 46L59.5 76" stroke={bodyShade} strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />

      {/* Cute blush cheeks */}
      <ellipse cx="35.5" cy="60" rx="4" ry="2.4" fill="#FDA4AF" fillOpacity="0.75" />
      <ellipse cx="60.5" cy="60" rx="4" ry="2.4" fill="#FDA4AF" fillOpacity="0.75" />

      {/* Eyes */}
      {isCool ? (
        <g>
          <rect x="33" y="50" width="13" height="8" rx="3" fill="#111827" />
          <rect x="50" y="50" width="13" height="8" rx="3" fill="#111827" />
          <path d="M46 53.5h4" stroke="#111827" strokeWidth="2.5" />
          <path d="M36 53h4M53 53h4" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      ) : isCelebrate ? (
        <g stroke="#111827" strokeWidth="2.8" strokeLinecap="round" fill="none">
          <path d="M36 55c1.5-3 5-3 6.5 0" />
          <path d="M53.5 55c1.5-3 5-3 6.5 0" />
        </g>
      ) : isIdle ? (
        <g>
          <circle cx="39.5" cy="54" r="3" fill="#111827" />
          <circle cx="56.5" cy="54" r="3" fill="#111827" />
          <circle cx="40.5" cy="53" r="1" fill="#FFFFFF" />
          <circle cx="57.5" cy="53" r="1" fill="#FFFFFF" />
        </g>
      ) : (
        <g>
          <circle cx="39.5" cy="54" r="3.4" fill="#111827" />
          <circle cx="56.5" cy="54" r="3.4" fill="#111827" />
          <circle cx="40.8" cy="52.6" r="1.2" fill="#FFFFFF" />
          <circle cx="57.8" cy="52.6" r="1.2" fill="#FFFFFF" />
        </g>
      )}

      {/* Mouth */}
      {isUrgent ? (
        <ellipse cx="48" cy="65" rx="4.5" ry="5" fill="#111827" />
      ) : isCelebrate ? (
        <path d="M41 61.5C43 68 53 68 55 61.5Z" fill="#111827" />
      ) : isIdle ? (
        <path d="M44 63.5h8" stroke="#111827" strokeWidth="2.5" strokeLinecap="round" />
      ) : (
        <path d="M42.5 62C45 66 51 66 53.5 62" stroke="#111827" strokeWidth="2.6" strokeLinecap="round" />
      )}

      {/* Tiny recycle heart badge on belly */}
      <circle cx="48" cy="75" r="4" fill="#FFFFFF" fillOpacity="0.28" />
      <path d="M46.5 75l1 1.2 2.2-2.4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
