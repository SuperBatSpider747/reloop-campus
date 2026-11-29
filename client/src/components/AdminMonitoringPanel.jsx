import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Globe,
  Laptop,
  Lock,
  Radio,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Smartphone,
  Tablet,
  UserCheck,
  UserPlus,
  UserX,
  Wifi,
} from 'lucide-react';
import { adminApi } from '../api/endpoints';
import { apiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Button, Card, Pill, ProgressBar, Skeleton, timeAgo } from './UI';

function formatUptime(sec = 0) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function DeviceIcon({ device }) {
  if (device === 'Mobile') return <Smartphone className="w-3.5 h-3.5" />;
  if (device === 'Tablet') return <Tablet className="w-3.5 h-3.5" />;
  return <Laptop className="w-3.5 h-3.5" />;
}

const EVENT_META = {
  login_success: { label: 'Login OK', tone: 'eco' },
  login_failed: { label: 'Failed', tone: 'urgent' },
  register: { label: 'New Signup', tone: 'lime' },
};

export default function AdminMonitoringPanel() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [userSearch, setUserSearch] = useState('');
  const [logFilter, setLogFilter] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [logs, setLogs] = useState([]);
  const [togglingId, setTogglingId] = useState(null);

  const loadMonitoring = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await adminApi.monitoring();
        setData(res.data);
        if (!logFilter && !logSearch) setLogs(res.data.recentLogins || []);
      } catch (err) {
        toast.error('Failed to load monitoring data', apiError(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [logFilter, logSearch, toast],
  );

  const loadFilteredLogs = useCallback(async () => {
    try {
      const res = await adminApi.logins({
        eventType: logFilter || undefined,
        q: logSearch || undefined,
        limit: 50,
      });
      setLogs(res.data || []);
    } catch (err) {
      toast.error('Failed to query login logs', apiError(err));
    }
  }, [logFilter, logSearch, toast]);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => loadMonitoring(true), 15000);
    return () => clearInterval(id);
  }, [autoRefresh, loadMonitoring]);

  useEffect(() => {
    if (!loading) loadFilteredLogs();
  }, [logFilter, logSearch, loading, loadFilteredLogs]);

  async function toggleAccountStatus(u) {
    setTogglingId(u._id);
    try {
      await adminApi.updateStatus(u._id, !u.isActive);
      toast.success(`${u.name} ${u.isActive ? 'suspended' : 'reactivated'}`);
      await loadMonitoring(true);
    } catch (err) {
      toast.error('Could not update account status', apiError(err));
    } finally {
      setTogglingId(null);
    }
  }

  function exportCsv() {
    if (!data?.userDirectory?.length) return;
    const headers = ['Name', 'Email', 'Role', 'Branch', 'Active', 'LoginCount', 'LastLoginAt', 'LastIP', 'LastDevice', 'CPBalance', 'ACPEarned', 'Streak', 'CreatedAt'];
    const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const rows = data.userDirectory.map((u) =>
      [
        u.name,
        u.email,
        u.role,
        u.branch || 'Campus',
        u.isActive ? 'Active' : 'Suspended',
        u.loginCount ?? 0,
        u.lastLoginAt || '',
        u.lastLoginIp || '',
        u.lastDevice || '',
        u.cpBalance ?? 0,
        u.acpEarned ?? 0,
        u.streak?.current ?? 0,
        u.createdAt || '',
      ]
        .map(esc)
        .join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reloop-users-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported!', 'User login telemetry downloaded.');
  }

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  const { system, auth, deviceBreakdown, browserBreakdown, activity7d, userDirectory } = data;
  const totalDevices = Math.max(1, deviceBreakdown.reduce((s, d) => s + d.count, 0));
  const maxDayTotal = Math.max(1, ...activity7d.map((d) => d.logins + d.reports + d.store + d.charity));

  const filteredUsers = userDirectory.filter((u) => {
    if (!userSearch.trim()) return true;
    const needle = userSearch.toLowerCase();
    return [u.name, u.email, u.branch, u.role, u.lastLoginIp, u.lastDevice].some((v) => String(v || '').toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-5">
      {/* Live Status & Controls Bar */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-eco-soft text-eco-dark text-xs font-extrabold border border-eco/25">
            <span className="w-2 h-2 rounded-full bg-eco animate-pulse" />
            API Healthy · {formatUptime(system.uptimeSeconds)}
          </span>
          <Pill tone="neutral">
            <Database className="w-3.5 h-3.5 text-eco" /> {system.dbName} ({system.dbState})
          </Pill>
          <Pill tone="sky">
            <Cpu className="w-3.5 h-3.5" /> {system.memoryRssMb} MB RAM · {system.nodeVersion}
          </Pill>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              autoRefresh ? 'bg-eco-soft text-eco-dark border-eco/30' : 'bg-canvas text-muted border-line'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-pulse text-eco' : ''}`} />
            {autoRefresh ? 'Auto 15s ON' : 'Auto OFF'}
          </button>
          <Button size="sm" variant="outline" onClick={() => loadMonitoring()} disabled={refreshing}>
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" variant="soft" onClick={exportCsv}>
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        </div>
      </Card>

      {/* Key Website & Auth Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4 bg-gradient-to-b from-eco-soft/45 to-white">
          <p className="text-[11px] font-bold text-muted flex items-center gap-1"><Wifi className="w-3.5 h-3.5 text-eco" /> Online (15m)</p>
          <p className="text-2xl font-extrabold text-eco tabular-nums mt-1">{auth.onlineCount}</p>
          <p className="text-[10px] text-muted mt-0.5">{auth.activeUsers24h} active 24h</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold text-muted flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-eco" /> Logins (24h)</p>
          <p className="text-2xl font-extrabold text-ink tabular-nums mt-1">{auth.logins24h}</p>
          <p className="text-[10px] text-muted mt-0.5">{auth.logins7d} in last 7d</p>
        </Card>

        <Card className={`p-4 ${auth.failed24h > 0 ? 'border-urgent/35 bg-urgent-soft/35' : ''}`}>
          <p className="text-[11px] font-bold text-muted flex items-center gap-1">
            <ShieldAlert className={`w-3.5 h-3.5 ${auth.failed24h > 0 ? 'text-urgent' : 'text-muted'}`} /> Failed Logins
          </p>
          <p className={`text-2xl font-extrabold tabular-nums mt-1 ${auth.failed24h > 0 ? 'text-urgent' : 'text-ink'}`}>{auth.failed24h}</p>
          <p className="text-[10px] text-muted mt-0.5">{auth.failed7d} in last 7d</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold text-muted flex items-center gap-1"><UserPlus className="w-3.5 h-3.5 text-lime" /> Signups (7d)</p>
          <p className="text-2xl font-extrabold text-ink tabular-nums mt-1">{auth.newSignups7d}</p>
          <p className="text-[10px] text-muted mt-0.5">{auth.totalUsers} total · {auth.suspendedUsers} susp.</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold text-muted flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-hot" /> API Traffic</p>
          <p className="text-2xl font-extrabold text-ink tabular-nums mt-1">{system.totalRequests.toLocaleString()}</p>
          <p className="text-[10px] text-muted mt-0.5">{system.requestsLast5m} reqs / 5m</p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-bold text-muted flex items-center gap-1"><Server className="w-3.5 h-3.5 text-sky-500" /> Latency / Err</p>
          <p className="text-2xl font-extrabold text-ink tabular-nums mt-1">{system.avgLatencyMs}ms</p>
          <p className="text-[10px] text-muted mt-0.5">{system.errorRatePct}% err ({system.error4xx}/{system.error5xx})</p>
        </Card>
      </div>

      {/* Active Sessions Online Now */}
      {system.onlineNow?.length > 0 && (
        <Card className="p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-ink flex items-center gap-1.5 mb-3">
            <span className="w-2 h-2 rounded-full bg-eco animate-ping" /> Active Sessions Right Now ({system.onlineNow.length})
          </p>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            {system.onlineNow.map((s) => (
              <div key={s.userId} className="p-3 rounded-2xl bg-canvas border border-line shrink-0 min-w-[220px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-ink truncate">{s.name}</span>
                  <Pill tone={s.role === 'admin' ? 'ink' : s.role === 'incharge' ? 'hot' : 'eco'} className="!text-[10px] !py-0.5">
                    {s.role}
                  </Pill>
                </div>
                <p className="text-[11px] text-muted truncate">{s.email}</p>
                <p className="text-[10px] font-mono text-eco-dark truncate">
                  {s.lastPath} · {s.ip}
                </p>
                <p className="text-[10px] text-muted">{s.device} · {timeAgo(s.lastSeenAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 7-Day Activity + Device/Browser Breakdown + Top Endpoints */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 7-Day Activity Bar Chart */}
        <Card className="lg:col-span-5 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
              <Activity className="w-4 h-4 text-eco" /> 7-Day Platform Activity
            </h3>
            <p className="text-[11px] text-muted mt-0.5">Daily logins vs. campus eco actions (reports, store, charity)</p>
          </div>

          <div className="mt-5 flex items-end gap-2 h-36 pt-2">
            {activity7d.map((d) => {
              const ecoActions = d.reports + d.store + d.charity;
              const loginH = Math.round((d.logins / maxDayTotal) * 96);
              const ecoH = Math.round((ecoActions / maxDayTotal) * 96);
              return (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-muted tabular-nums">{d.logins + ecoActions}</span>
                  <div className="w-full flex flex-col justify-end items-center gap-0.5 h-24">
                    {ecoActions > 0 && (
                      <div
                        title={`${ecoActions} eco actions`}
                        className="w-full max-w-[26px] rounded-t-md bg-lime"
                        style={{ height: `${Math.max(6, ecoH)}px` }}
                      />
                    )}
                    <div
                      title={`${d.logins} logins`}
                      className="w-full max-w-[26px] rounded-t-md bg-eco"
                      style={{ height: `${Math.max(4, loginH)}px` }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-muted tabular-nums">{d.label}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-line flex items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-eco" /> Logins</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-lime" /> Reports / Store / Charity</span>
          </div>
        </Card>

        {/* Devices & Browsers */}
        <Card className="lg:col-span-3 p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
            <Globe className="w-4 h-4 text-hot" /> Clients (7d)
          </h3>
          <div className="space-y-2.5">
            {deviceBreakdown.map((d) => (
              <div key={d.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink inline-flex items-center gap-1.5">
                    <DeviceIcon device={d.label} /> {d.label}
                  </span>
                  <span className="font-extrabold tabular-nums text-muted">
                    {Math.round((d.count / totalDevices) * 100)}% ({d.count})
                  </span>
                </div>
                <ProgressBar value={d.count} max={totalDevices} height="h-2" />
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-line flex flex-wrap gap-1.5">
            {browserBreakdown.map((b) => (
              <Pill key={b.label} tone="neutral" className="!text-[10px]">
                {b.label}: {b.count}
              </Pill>
            ))}
          </div>
        </Card>

        {/* Top API Routes */}
        <Card className="lg:col-span-4 p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-500" /> Top API Endpoints (Live)
          </h3>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {system.topRoutes.length === 0 ? (
              <p className="text-xs text-muted py-4 text-center">Waiting for traffic...</p>
            ) : (
              system.topRoutes.map((r) => (
                <div key={r.route} className="p-2.5 rounded-xl bg-canvas border border-line flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[11px] font-bold text-ink truncate">{r.route}</span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-[11px] font-extrabold text-eco">{r.hits}×</span>
                    <span className="text-[10px] text-muted">{r.avgMs}ms</span>
                    {r.errors > 0 && <span className="text-[10px] font-bold text-urgent">{r.errors} err</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* USER LOGIN TELEMETRY DIRECTORY */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-ink">User Login Details & Account Monitor ({filteredUsers.length})</h3>
            <p className="text-xs text-muted">Track every user’s login frequency, last IP, device/browser, engagement & account status.</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter email, IP, branch..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-line bg-canvas text-xs"
            />
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-2.5">
          {filteredUsers.map((u) => (
            <div key={u._id} className="p-3.5 rounded-2xl bg-canvas border border-line space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-ink truncate">{u.name}</p>
                  <p className="text-[11px] text-muted truncate">{u.email}</p>
                </div>
                <Pill tone={u.isActive ? 'eco' : 'urgent'} className="!text-[10px]">
                  {u.isActive ? 'Active' : 'Suspended'}
                </Pill>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-xl p-2.5 border border-line">
                <div>
                  <span className="text-muted block text-[10px]">Logins / Last Seen</span>
                  <strong className="text-ink tabular-nums">{u.loginCount ?? 0}× · {u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</strong>
                </div>
                <div>
                  <span className="text-muted block text-[10px]">Last IP</span>
                  <strong className="font-mono text-ink">{u.lastLoginIp || '—'}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-muted block text-[10px]">Device / Browser</span>
                  <span className="font-semibold text-ink">{u.lastDevice || 'No login recorded'}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-eco tabular-nums">
                  {u.cpBalance} CP · {u.acpEarned} ACP · {u.role} ({u.branch || 'Campus'})
                </span>
                <Button
                  size="sm"
                  variant={u.isActive ? 'outline' : 'soft'}
                  disabled={togglingId === u._id}
                  onClick={() => toggleAccountStatus(u)}
                >
                  {u.isActive ? <><UserX className="w-3.5 h-3.5" /> Suspend</> : <><CheckCircle2 className="w-3.5 h-3.5" /> Restore</>}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-[10px] uppercase text-muted">
              <tr>
                <th className="py-2.5 pr-3">User & Role</th>
                <th className="py-2.5 px-3 text-right">Logins</th>
                <th className="py-2.5 px-3">Last Login</th>
                <th className="py-2.5 px-3">Last IP & Device</th>
                <th className="py-2.5 px-3 text-right">CP / ACP</th>
                <th className="py-2.5 pl-3 text-right">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredUsers.map((u) => (
                <tr key={u._id} className={!u.isActive ? 'opacity-60' : ''}>
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink">{u.name}</span>
                      <Pill tone={u.role === 'admin' ? 'ink' : u.role === 'incharge' ? 'hot' : 'neutral'} className="!text-[10px] !py-0.5">
                        {u.role}{u.branch ? ` · ${u.branch}` : ''}
                      </Pill>
                    </div>
                    <p className="text-[11px] text-muted">{u.email}</p>
                  </td>
                  <td className="py-3 px-3 text-right font-extrabold tabular-nums text-ink">{u.loginCount ?? 0}</td>
                  <td className="py-3 px-3 text-muted whitespace-nowrap">
                    {u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-mono text-[11px] text-ink">{u.lastLoginIp || '—'}</p>
                    <p className="text-[10px] text-muted">{u.lastDevice || '—'}</p>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    <span className="font-bold text-eco">{u.cpBalance} CP</span>
                    <span className="block text-[10px] text-muted">{u.acpEarned} ACP · 🔥{u.streak?.current ?? 0}d</span>
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <Button
                      size="sm"
                      variant={u.isActive ? 'outline' : 'soft'}
                      disabled={togglingId === u._id}
                      onClick={() => toggleAccountStatus(u)}
                    >
                      {u.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* SECURITY & LOGIN AUDIT STREAM */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-ink flex items-center gap-2">
              <Lock className="w-4 h-4 text-eco" /> Login & Security Audit Stream ({logs.length})
            </h3>
            <p className="text-xs text-muted">Every sign-in, new registration, and failed password attempt with IP & device.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex p-1 rounded-xl bg-canvas border border-line">
              {[
                { id: '', label: 'All' },
                { id: 'login_success', label: 'Success' },
                { id: 'login_failed', label: 'Failed' },
                { id: 'register', label: 'Signups' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLogFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    logFilter === f.id ? 'bg-ink text-white' : 'text-muted'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <input
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Search email / IP..."
              className="px-3 py-1.5 rounded-xl border border-line bg-canvas text-xs w-44"
            />
          </div>
        </div>

        <div className="divide-y divide-line">
          {logs.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No login events match your filter.</p>
          ) : (
            logs.map((ev) => {
              const badge = EVENT_META[ev.eventType] || { label: ev.eventType, tone: 'neutral' };
              return (
                <div key={ev._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                    <Pill tone={badge.tone} className="shrink-0">
                      {ev.eventType === 'login_failed' && <AlertOctagon className="w-3 h-3" />}
                      {badge.label}
                    </Pill>
                    <div className="min-w-0">
                      <p className="font-bold text-ink truncate">
                        {ev.email} {ev.user?.name ? <span className="font-normal text-muted">({ev.user.name})</span> : null}
                      </p>
                      <p className="text-[11px] text-muted">
                        {ev.reason || 'Auth event'} · <span className="font-mono text-ink">{ev.ip}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end shrink-0">
                    <Pill tone="neutral" className="!text-[10px]">
                      <DeviceIcon device={ev.device} /> {ev.browser} / {ev.os}
                    </Pill>
                    <span className="text-[11px] text-muted whitespace-nowrap">{timeAgo(ev.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
