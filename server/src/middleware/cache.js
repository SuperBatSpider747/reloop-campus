/**
 * Lightweight in-memory micro-cache for read-heavy aggregation routes (leaderboards, turf, stats, meta).
 * Automatically busts on any mutating request (POST/PUT/PATCH/DELETE) so data never goes stale.
 */
const store = new Map();
const MAX_ENTRIES = 200;

export function clearResponseCache() {
  store.clear();
}

export function bustCacheOnMutation(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    res.on('finish', () => {
      if (res.statusCode < 400) store.clear();
    });
  }
  next();
}

/**
 * Cache JSON responses for `ttlSeconds`.
 * Set `perUser: true` if response varies by authenticated user (e.g. `me` row on individuals board).
 */
export function cacheResponse(ttlSeconds = 15, { perUser = false } = {}) {
  const ttlMs = ttlSeconds * 1000;
  return (req, res, next) => {
    if (req.method !== 'GET') return next();
    const scope = perUser ? String(req.user?._id || 'anon') : 'shared';
    const key = `${scope}:${req.originalUrl}`;
    const hit = store.get(key);

    if (hit && hit.expiresAt > Date.now()) {
      res.setHeader('X-Cache', 'HIT');
      return res.status(hit.status).json(hit.body);
    }

    const origJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (store.size >= MAX_ENTRIES) {
          const oldest = store.keys().next().value;
          store.delete(oldest);
        }
        store.set(key, { status: res.statusCode, body, expiresAt: Date.now() + ttlMs });
        res.setHeader('X-Cache', 'MISS');
      }
      return origJson(body);
    };
    next();
  };
}
