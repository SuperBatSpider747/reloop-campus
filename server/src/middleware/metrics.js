/** Lightweight user-agent & IP parser (zero external deps). */
export function parseClientMeta(req) {
  const rawIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || req.socket?.remoteAddress || 'unknown';
  const ip = rawIp.replace(/^::ffff:/, '');
  const ua = String(req.headers['user-agent'] || '').slice(0, 300);

  const isTablet = /ipad|tablet|playbook|silk/i.test(ua);
  const isMobile = !isTablet && /mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua);
  const device = isTablet ? 'Tablet' : isMobile ? 'Mobile' : ua ? 'Desktop' : 'Unknown';

  let browser = 'Other';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/firefox/i.test(ua)) browser = 'Firefox';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/curl|powershell|postman|axios/i.test(ua)) browser = 'API Client';

  let os = 'Other';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { ip, userAgent: ua, device, browser, os, summary: `${device} · ${browser} / ${os}` };
}

// In-memory live request & active-session telemetry
const state = {
  startedAt: new Date(),
  totalRequests: 0,
  error4xx: 0,
  error5xx: 0,
  totalLatencyMs: 0,
  recentTimestamps: [], // timestamps in last 5 mins
  routes: new Map(), // key -> { count, totalMs, errors }
  activeUsers: new Map(), // userId -> { userId, name, email, role, branch, lastSeenAt, lastPath, ip, device }
};

function normalizePath(url = '') {
  const path = url.split('?')[0];
  return path.replace(/\/[a-f\d]{24}\b/gi, '/:id');
}

export function requestTelemetry(req, res, next) {
  const start = performance.now();
  res.on('finish', () => {
    const ms = Math.max(0.1, performance.now() - start);
    const now = Date.now();
    state.totalRequests += 1;
    state.totalLatencyMs += ms;
    if (res.statusCode >= 500) state.error5xx += 1;
    else if (res.statusCode >= 400) state.error4xx += 1;

    state.recentTimestamps.push(now);
    const cutoff5m = now - 5 * 60_000;
    while (state.recentTimestamps.length && state.recentTimestamps[0] < cutoff5m) {
      state.recentTimestamps.shift();
    }

    const key = `${req.method} ${normalizePath(req.originalUrl)}`;
    const entry = state.routes.get(key) || { count: 0, totalMs: 0, errors: 0 };
    entry.count += 1;
    entry.totalMs += ms;
    if (res.statusCode >= 400) entry.errors += 1;
    state.routes.set(key, entry);

    if (req.user?._id) {
      const meta = parseClientMeta(req);
      state.activeUsers.set(String(req.user._id), {
        userId: String(req.user._id),
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        branch: req.user.branch,
        lastSeenAt: new Date(now),
        lastPath: normalizePath(req.originalUrl),
        ip: meta.ip,
        device: meta.summary,
      });
    }
  });
  next();
}

export function getLiveMetrics() {
  const now = Date.now();
  const cutoff5m = now - 5 * 60_000;
  const cutoff15m = now - 15 * 60_000;
  while (state.recentTimestamps.length && state.recentTimestamps[0] < cutoff5m) {
    state.recentTimestamps.shift();
  }
  for (const [id, info] of state.activeUsers.entries()) {
    if (info.lastSeenAt.getTime() < cutoff15m) state.activeUsers.delete(id);
  }

  const mem = process.memoryUsage();
  const topRoutes = [...state.routes.entries()]
    .map(([route, v]) => ({
      route,
      hits: v.count,
      avgMs: Math.round((v.totalMs / v.count) * 10) / 10,
      errors: v.errors,
    }))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 10);

  return {
    startedAt: state.startedAt,
    uptimeSeconds: Math.round(process.uptime()),
    nodeVersion: process.version,
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    memoryHeapMb: Math.round(mem.heapUsed / 1024 / 1024),
    totalRequests: state.totalRequests,
    requestsLast5m: state.recentTimestamps.length,
    error4xx: state.error4xx,
    error5xx: state.error5xx,
    errorRatePct: state.totalRequests ? Math.round(((state.error4xx + state.error5xx) / state.totalRequests) * 1000) / 10 : 0,
    avgLatencyMs: state.totalRequests ? Math.round((state.totalLatencyMs / state.totalRequests) * 10) / 10 : 0,
    onlineNow: [...state.activeUsers.values()].sort((a, b) => b.lastSeenAt - a.lastSeenAt),
    topRoutes,
  };
}
