import axios from 'axios';

const TOKEN_KEY = 'reloop_jwt';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

// Lightweight GET response cache + in-flight request deduplication
const responseCache = new Map();
const inflight = new Map();

export function clearApiCache() {
  responseCache.clear();
  inflight.clear();
}

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => {
    const method = (res.config?.method || 'get').toLowerCase();
    if (method !== 'get') responseCache.clear();
    return res;
  },
  (err) => {
    if (err.response?.status === 401 && onUnauthorized && !err.config?.url?.includes('/auth/login')) {
      clearApiCache();
      onUnauthorized();
    }
    return Promise.reject(err);
  },
);

function cacheKey(url, params) {
  if (!params) return url;
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return qs ? `${url}?${qs}` : url;
}

/** Deduplicated, short-TTL cached GET for instant tab switching. */
export function cachedGet(url, { params, ttlMs = 15000 } = {}) {
  const key = cacheKey(url, params);
  const hit = responseCache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return Promise.resolve(hit.data);
  }
  if (inflight.has(key)) return inflight.get(key);

  const req = api
    .get(url, { params })
    .then((res) => {
      if (ttlMs > 0) {
        if (responseCache.size > 120) responseCache.delete(responseCache.keys().next().value);
        responseCache.set(key, { data: res.data, expiresAt: Date.now() + ttlMs });
      }
      return res.data;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, req);
  return req;
}

export function apiError(err, fallback = 'Something went sideways — try again') {
  const data = err?.response?.data;
  if (data?.error?.details?.length) {
    return `${data.error.message}: ${data.error.details[0].message}`;
  }
  if (data?.error?.message) return data.error.message;
  if (err?.response?.status === 500 && !data) {
    return import.meta.env.DEV
      ? 'Backend API (port 5000) is not running — start "npm run dev" inside /server'
      : 'Server is warming up or temporarily unreachable — please retry in a moment';
  }
  return err?.message || fallback;
}
