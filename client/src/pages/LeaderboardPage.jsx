import { useCallback, useEffect, useState } from 'react';
import { Award, Building2, Crown, Flame, MapPin, Shield, Siren, Trophy, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePrefs } from '../context/PreferencesContext';
import { leaderboardApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { AvatarSticker, Card, Pill, Skeleton } from '../components/UI';
import ThoughtNote from '../components/ThoughtNote';

const PERIODS = [
  { id: 'week', label: 'This Week' },
  { id: 'month', label: '30 Days' },
  { id: 'semester', label: 'Semester' },
  { id: 'all', label: 'All Time' },
];

function TurfMapSvg({ zones, selectedId, onSelect, isDark }) {
  return (
    <div
      className={`relative w-full rounded-2xl border border-line p-3 overflow-hidden ${
        isDark ? 'bg-gradient-to-br from-[#0F1B15] via-[#131C17] to-[#162417]' : 'bg-gradient-to-br from-[#F1F8F3] via-canvas to-[#F7FAE8]'
      }`}
    >
      <svg viewBox="0 0 640 380" className="w-full h-auto select-none" role="img" aria-label="Campus Perimeter Turf Map">
        {/* Soft campus perimeter track */}
        <rect
          x="40"
          y="28"
          width="560"
          height="324"
          rx="56"
          fill={isDark ? '#18241D' : '#FFFFFF'}
          fillOpacity={isDark ? '0.9' : '0.82'}
          stroke={isDark ? '#2D4136' : '#D1D5DB'}
          strokeWidth="2.5"
          strokeDasharray="8 6"
        />
        {/* Inner quad paths */}
        <path d="M120 190 H520 M320 60 V320" stroke={isDark ? '#26372E' : '#E5E7EB'} strokeWidth="2" />
        <circle
          cx="320"
          cy="190"
          r="52"
          fill={isDark ? '#1B3117' : '#ECFCCB'}
          fillOpacity="0.55"
          stroke="#84CC16"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text x="320" y="252" textAnchor="middle" fontSize="10" fontWeight="700" fill={isDark ? '#8FA398' : '#6B7280'} letterSpacing="1.5">
          CAMPUS PERIMETER TURF
        </text>

        {/* Sector Nodes */}
        {zones.map((z) => {
          const cx = 56 + (z.map.x / 100) * 528;
          const cy = 36 + (z.map.y / 100) * 308;
          const fill = z.owner?.color || '#9CA3AF';
          const selected = selectedId === z.id;
          return (
            <g
              key={z.id}
              transform={`translate(${cx}, ${cy})`}
              onClick={() => onSelect(z)}
              className="cursor-pointer group"
            >
              {selected && <circle r="34" fill={fill} fillOpacity="0.18" stroke={fill} strokeWidth="2" />}
              <circle r="24" fill={fill} stroke="#FFFFFF" strokeWidth="3.5" className="transition-transform group-hover:scale-110" />
              <text y="5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#FFFFFF">
                {z.owner?.code || '?'}
              </text>
              {/* Zone pill label */}
              <g transform="translate(0, 34)">
                <rect x="-56" y="-10" width="112" height="19" rx="9.5" fill="#111827" fillOpacity={selected ? '0.95' : '0.8'} />
                <text y="3" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#FFFFFF">
                  {z.emoji} {z.name.length > 15 ? `${z.name.slice(0, 14)}…` : z.name}
                </text>
              </g>
              {/* Live SOS hazard pulse */}
              {z.liveSos > 0 && (
                <g transform="translate(18, -18)">
                  <circle r="9" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2" />
                  <text y="3" textAnchor="middle" fontSize="9" fontWeight="800" fill="#FFFFFF">!</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Podium({ entries, type }) {
  // Flashy Olympic-style Podium: #2 Silver left, #1 Gold Crown center tall, #3 Bronze right
  const slots = [
    {
      idx: 1,
      rank: '#2',
      height: 'h-28',
      medal: '🥈',
      ring: 'border-slate-300/70 bg-gradient-to-b from-slate-200/70 via-white to-slate-100/50 dark:from-slate-700/60 dark:via-card dark:to-slate-800/40 shadow-sm',
      badge: 'bg-slate-600 text-white',
    },
    {
      idx: 0,
      rank: '#1',
      height: 'h-36',
      medal: '👑',
      ring: 'border-amber-400/80 ring-2 ring-amber-400/35 bg-gradient-to-b from-amber-300/50 via-amber-100/40 to-white dark:from-amber-500/30 dark:via-amber-900/20 dark:to-card shadow-lg',
      badge: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm',
    },
    {
      idx: 2,
      rank: '#3',
      height: 'h-24',
      medal: '🥉',
      ring: 'border-orange-300/70 bg-gradient-to-b from-orange-200/60 via-white to-orange-50/40 dark:from-orange-900/35 dark:via-card dark:to-orange-950/20 shadow-sm',
      badge: 'bg-orange-600 text-white',
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 items-end pt-5 pb-1">
      {slots.map(({ idx, rank, height, medal, ring, badge }) => {
        const row = entries[idx];
        if (!row) return <div key={idx} />;
        const title = type === 'branch' ? row.code : type === 'squad' ? row.squadName : row.name;
        const subtitle =
          type === 'branch'
            ? row.name
            : type === 'squad'
              ? `${row.branch || 'Campus'} · ${row.cleanups} cleanups`
              : row.auraTitle;
        const score = type === 'branch' ? row._score : type === 'squad' ? row.cpEarned : row.score;
        const color = row.color || row.branchColor || '#16A34A';

        return (
          <div key={idx} className="flex flex-col items-center text-center group">
            <span className={`text-2xl mb-1 ${idx === 0 ? 'animate-float' : ''}`}>{medal}</span>
            <div className={`rounded-full p-0.5 ${idx === 0 ? 'bg-gradient-to-tr from-amber-400 via-lime to-eco shadow-md' : ''}`}>
              <AvatarSticker name={title} color={color} size={idx === 0 ? 'lg' : 'md'} />
            </div>
            <p className="text-xs sm:text-sm font-extrabold text-ink mt-2 line-clamp-1">{title}</p>
            <p className="text-[10px] font-bold text-eco-dark line-clamp-1">{subtitle}</p>
            <div className={`mt-2.5 w-full ${height} rounded-t-2xl border ${ring} flex flex-col items-center justify-center p-2 relative transition-transform duration-200 group-hover:-translate-y-1`}>
              <span className={`absolute -top-2.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badge}`}>
                {rank}
              </span>
              <span className="text-lg sm:text-2xl font-extrabold text-ink tabular-nums">{score?.toLocaleString()}</span>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                {type === 'branch' ? row._unit : 'CP'}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { t, isDark } = usePrefs();
  const toast = useToast();

  const [period, setPeriod] = useState('semester');
  const [boardTab, setBoardTab] = useState('branches'); // branches | individuals | squads
  const [branchMetric, setBranchMetric] = useState('total'); // total | perCapita
  const [loading, setLoading] = useState(true);

  const [turf, setTurf] = useState({ zones: [], owners: [] });
  const [selectedZone, setSelectedZone] = useState(null);
  const [branches, setBranches] = useState({ byTotalImpact: [], byPerCapita: [] });
  const [individuals, setIndividuals] = useState({ podium: [], board: [], me: null });
  const [squads, setSquads] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, b, ind, sq] = await Promise.all([
        leaderboardApi.turf({ period }),
        leaderboardApi.branches({ period }),
        leaderboardApi.individuals({ period, limit: 25 }),
        leaderboardApi.squads({ period, limit: 20 }),
      ]);
      setTurf(t.data);
      setSelectedZone((prev) => t.data.zones.find((z) => z.id === prev?.id) || t.data.zones[0] || null);
      setBranches(b.data);
      setIndividuals(ind.data);
      setSquads(sq.data.board || []);
    } catch (err) {
      toast.error('Failed to load leaderboards', apiError(err));
    } finally {
      setLoading(false);
    }
  }, [period, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const branchRows = (branchMetric === 'total' ? branches.byTotalImpact : branches.byPerCapita).map((r) => ({
    ...r,
    _score: branchMetric === 'total' ? r.totalImpact : r.perCapitaActiveScore,
    _unit: branchMetric === 'total' ? 'Total CP' : 'CP / Active',
  }));

  return (
    <div className="space-y-5">
      <ThoughtNote id="turf-tip" emoji="🌿" title="Friendly campus celebration">
        Every branch helps keep our shared campus blooming — toggle between Total Impact, Per-Capita Fairness, and Cross-Branch Squads, or tap any sector pill below the map!
      </ThoughtNote>

      {/* Header + Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink flex items-center gap-2">
            <Trophy className="w-6 h-6 text-eco" /> {t('leaderboardTitle')}
          </h1>
          <p className="text-xs text-muted mt-0.5">{t('leaderboardSub')}</p>
        </div>
        <div className="flex p-1 rounded-2xl bg-white border border-line w-fit">
          {[
            { id: 'week', label: t('periodWeek') },
            { id: 'month', label: t('periodMonth') },
            { id: 'semester', label: t('periodSemester') },
            { id: 'all', label: t('periodAll') },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                period === p.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-5">
          <Skeleton className="h-80" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <>
          {/* SECTION 1: INTERACTIVE CAMPUS PERIMETER TURF MAP */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Card className="lg:col-span-8 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-extrabold text-ink flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-eco" /> Campus Perimeter Turf Map
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {turf.owners.slice(0, 4).map((o) => (
                    <span
                      key={o.code}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-canvas border border-line"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: o.color }} />
                      {o.code}: {o.zones}
                    </span>
                  ))}
                </div>
              </div>

              <TurfMapSvg zones={turf.zones} selectedId={selectedZone?.id} onSelect={setSelectedZone} isDark={isDark} />

              {/* All 8 Perimeter Zones — Wrapped cleanly so every turf name is visible without clipping */}
              <div className="flex flex-wrap gap-2 pt-1.5">
                {turf.zones.map((z) => {
                  const active = selectedZone?.id === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZone(z)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer transition-all ${
                        active ? 'bg-ink text-white border-ink shadow-xs' : 'bg-canvas text-ink border-line hover:border-eco/45'
                      }`}
                    >
                      <span>{z.emoji}</span>
                      <span>{z.name}</span>
                      {z.owner && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] leading-none text-white" style={{ backgroundColor: z.owner.color }}>
                          {z.owner.code}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Selected Sector Inspector */}
            <Card className="lg:col-span-4 p-5 flex flex-col justify-between">
              {selectedZone ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-2xl">{selectedZone.emoji}</span>
                      <h3 className="text-lg font-extrabold text-ink mt-1">{selectedZone.name}</h3>
                      <p className="text-xs text-muted">
                        {selectedZone.totalResolved} verified cleanup{selectedZone.totalResolved === 1 ? '' : 's'}
                      </p>
                    </div>
                    {selectedZone.liveSos > 0 && (
                      <Pill tone="urgent" className="animate-pulse">
                        <Siren className="w-3 h-3" /> {selectedZone.liveSos} SOS
                      </Pill>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-canvas border border-line">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Current Turf Holder</p>
                    {selectedZone.owner ? (
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-9 h-9 rounded-xl text-white font-extrabold text-xs flex items-center justify-center"
                            style={{ backgroundColor: selectedZone.owner.color }}
                          >
                            {selectedZone.owner.code}
                          </span>
                          <div>
                            <p className="text-sm font-extrabold text-ink">{selectedZone.owner.name}</p>
                            <p className="text-[11px] text-muted">
                              {selectedZone.contested ? 'Contested tie!' : `Leading by +${selectedZone.leadMargin} cleanup(s)`}
                            </p>
                          </div>
                        </div>
                        <Crown className="w-5 h-5 text-amber-500" />
                      </div>
                    ) : (
                      <p className="text-xs text-muted mt-1">Unclaimed — first verified cleanup takes this zone!</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">Sector Standings</p>
                    {selectedZone.standings.length === 0 ? (
                      <p className="text-xs text-muted">No branch cleanups logged here yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {selectedZone.standings.map((s) => (
                          <div key={s.branch} className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-2 font-bold text-ink">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                              {s.branch}
                            </span>
                            <span className="font-extrabold tabular-nums text-ink">{s.resolved} resolved</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 pt-3 border-t border-line flex items-center justify-between text-xs text-muted">
                <span>Open hazards in sector</span>
                <span className="font-extrabold text-ink tabular-nums">{selectedZone?.openIssues ?? 0}</span>
              </div>
            </Card>
          </div>

          {/* SECTION 2: GAMIFIED PODIUM + RANKED TABLES */}
          <Card className="p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'branches', label: 'Branch Leaderboard', icon: Building2 },
                  { id: 'individuals', label: 'Individuals', icon: Award },
                  { id: 'squads', label: 'Cleanup Squads', icon: Users },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBoardTab(id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                      boardTab === id ? 'bg-ink text-white border-ink' : 'bg-canvas text-muted border-line hover:text-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {label}
                  </button>
                ))}
              </div>

              {boardTab === 'branches' && (
                <div className="flex p-1 rounded-xl bg-canvas border border-line w-fit">
                  <button
                    type="button"
                    onClick={() => setBranchMetric('total')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      branchMetric === 'total' ? 'bg-eco text-white' : 'text-muted'
                    }`}
                  >
                    Total Impact
                  </button>
                  <button
                    type="button"
                    onClick={() => setBranchMetric('perCapita')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      branchMetric === 'perCapita' ? 'bg-eco text-white' : 'text-muted'
                    }`}
                  >
                    Per-Capita Active
                  </button>
                </div>
              )}
            </div>

            {/* Top-3 Podium */}
            <Podium
              entries={boardTab === 'branches' ? branchRows : boardTab === 'squads' ? squads : individuals.podium}
              type={boardTab === 'branches' ? 'branch' : boardTab === 'squads' ? 'squad' : 'individual'}
            />

            {/* Ranked Mobile Cards + Desktop Table */}
            <div className="pt-2 border-t border-line">
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {boardTab === 'branches' &&
                  branchRows.map((b) => (
                    <div
                      key={b.code}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                        b.code === user.branch ? 'bg-eco-soft/45 border-eco/30' : 'bg-canvas border-line'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-xs font-extrabold text-muted tabular-nums">#{b.rank}</span>
                        <span className="w-9 h-9 rounded-xl text-white font-extrabold text-xs flex items-center justify-center shrink-0" style={{ backgroundColor: b.color }}>
                          {b.code}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-ink truncate">{b.name}</p>
                          <p className="text-[10px] text-muted">
                            {b.zonesOwned.length} turf · {b.participationPct}% active · {b.perCapitaActiveScore}/student
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-extrabold text-eco">{b._score.toLocaleString()}</p>
                        <p className="text-[10px] text-muted">{b._unit}</p>
                      </div>
                    </div>
                  ))}

                {boardTab === 'individuals' &&
                  individuals.board.map((row) => {
                    const isMe = String(row.userId) === String(user._id);
                    return (
                      <div
                        key={row.userId}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                          isMe ? 'bg-eco-soft/45 border-eco/30' : 'bg-canvas border-line'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-xs font-extrabold text-muted tabular-nums">#{row.rank}</span>
                          <AvatarSticker name={row.name} color={row.branchColor} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-ink truncate">
                              {row.name} {isMe && <span className="text-eco">(You)</span>}
                            </p>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="text-[10px] font-bold text-eco-dark">{row.auraTitle}</span>
                              <span className="text-[10px] text-muted">· {row.branch}</span>
                              <span className="text-[10px] font-bold text-hot">🔥{row.streak}d</span>
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-eco tabular-nums shrink-0">{row.score.toLocaleString()} CP</span>
                      </div>
                    );
                  })}

                {boardTab === 'squads' &&
                  squads.map((sq) => (
                    <div key={sq.squadName} className="p-3.5 rounded-2xl bg-canvas border border-line flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-xs font-extrabold text-muted tabular-nums">#{sq.rank}</span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-ink truncate">{sq.squadName}</p>
                          <p className="text-[10px] text-muted">
                            {sq.branch || 'Mixed'} · {sq.cleanups} cleanups · {sq.memberCount} members
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-eco tabular-nums shrink-0">{sq.cpEarned.toLocaleString()} CP</span>
                    </div>
                  ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
              {boardTab === 'branches' && (
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-muted border-b border-line">
                    <tr>
                      <th className="py-2.5 pr-3">Rank</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Turf Owned</th>
                      <th className="py-2.5 px-3 text-right">Participation</th>
                      <th className="py-2.5 px-3 text-right">Per-Capita</th>
                      <th className="py-2.5 pl-3 text-right">Total Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {branchRows.map((b) => (
                      <tr key={b.code} className={b.code === user.branch ? 'bg-eco-soft/35' : ''}>
                        <td className="py-3 pr-3 font-extrabold text-ink tabular-nums">#{b.rank}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-xl text-white font-extrabold text-[11px] flex items-center justify-center" style={{ backgroundColor: b.color }}>
                              {b.code}
                            </span>
                            <div>
                              <p className="font-bold text-ink">{b.name}</p>
                              <p className="text-[10px] text-muted">{b.resolvedIssues} cleanups · {b.sosClutches} SOS clutches</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <Pill tone={b.zonesOwned.length > 0 ? 'eco' : 'neutral'}>
                            <Shield className="w-3 h-3" /> {b.zonesOwned.length} zone{b.zonesOwned.length === 1 ? '' : 's'}
                          </Pill>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-muted">
                          {b.activeMembers}/{b.members} ({b.participationPct}%)
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold tabular-nums text-ink">{b.perCapitaActiveScore} CP</td>
                        <td className="py-3 pl-3 text-right font-extrabold tabular-nums text-eco">{b.totalImpact.toLocaleString()} CP</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {boardTab === 'individuals' && (
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-muted border-b border-line">
                    <tr>
                      <th className="py-2.5 pr-3">Rank</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Aura Title</th>
                      <th className="py-2.5 px-3 text-right">Streak</th>
                      <th className="py-2.5 pl-3 text-right">Impact CP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {individuals.board.map((row) => {
                      const isMe = String(row.userId) === String(user._id);
                      return (
                        <tr key={row.userId} className={isMe ? 'bg-eco-soft/45' : ''}>
                          <td className="py-3 pr-3 font-extrabold text-ink tabular-nums">#{row.rank}</td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <AvatarSticker name={row.name} color={row.branchColor} size="sm" />
                              <div>
                                <p className="font-bold text-ink">
                                  {row.name} {isMe && <span className="text-eco">(You)</span>}
                                </p>
                                <p className="text-[10px] text-muted">{row.branch} · {row.actions} verified actions</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3"><Pill tone="lime">{row.auraTitle}</Pill></td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <span className="inline-flex items-center gap-1 font-bold text-hot">
                              <Flame className="w-3.5 h-3.5" /> {row.streak}d
                            </span>
                          </td>
                          <td className="py-3 pl-3 text-right font-extrabold tabular-nums text-eco">{row.score.toLocaleString()} CP</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {boardTab === 'squads' && (
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase text-muted border-b border-line">
                    <tr>
                      <th className="py-2.5 pr-3">Rank</th>
                      <th className="py-2.5 px-3">Squad</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3 text-right">Cleanups</th>
                      <th className="py-2.5 pl-3 text-right">Total CP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {squads.map((sq) => (
                      <tr key={sq.squadName}>
                        <td className="py-3 pr-3 font-extrabold text-ink tabular-nums">#{sq.rank}</td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-ink">{sq.squadName}</p>
                          <p className="text-[10px] text-muted">{sq.memberCount} members · {sq.sosClutches} SOS clutches</p>
                        </td>
                        <td className="py-3 px-3"><Pill tone="eco">{sq.branch || 'Mixed'}</Pill></td>
                        <td className="py-3 px-3 text-right font-bold tabular-nums">{sq.cleanups}</td>
                        <td className="py-3 pl-3 text-right font-extrabold tabular-nums text-eco">{sq.cpEarned.toLocaleString()} CP</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
