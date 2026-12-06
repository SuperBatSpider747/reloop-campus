import { api, cachedGet } from './client';

const unwrap = (promise) => promise.then((r) => r.data);

export const metaApi = {
  get: () => cachedGet('/meta', { ttlMs: 60000 }),
  health: () => unwrap(api.get('/health')),
};

export const authApi = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  demoStudent: () => unwrap(api.post('/auth/demo-student')),
  me: () => unwrap(api.get('/auth/me')),
};

export const userApi = {
  updateMe: (body) => unwrap(api.patch('/users/me', body)),
  getWishlist: () => cachedGet('/users/me/wishlist', { ttlMs: 15000 }),
  setWishlist: (keywords) => unwrap(api.put('/users/me/wishlist', { keywords })),
  profile: (id) => cachedGet(`/users/${id}`, { ttlMs: 20000 }),
};

export const pointsApi = {
  summary: () => cachedGet('/points/summary', { ttlMs: 10000 }),
  combo: () => cachedGet('/points/combo', { ttlMs: 10000 }),
  ledger: (params) => cachedGet('/points/ledger', { params, ttlMs: 10000 }),
};

export const acpApi = {
  gauge: () => cachedGet('/acp/gauge', { ttlMs: 10000 }),
  history: () => cachedGet('/acp/history', { ttlMs: 15000 }),
  convert: (acp) => unwrap(api.post('/acp/convert', { acp })),
};

export const notificationsApi = {
  list: (params) => unwrap(api.get('/notifications', { params })),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.patch('/notifications/read-all')),
};

export const reportsApi = {
  list: (params) => cachedGet('/reports', { params, ttlMs: 10000 }),
  activeSos: () => cachedGet('/reports/sos/active', { ttlMs: 8000 }),
  glowUps: (params) => cachedGet('/reports/feed/glowups', { params, ttlMs: 15000 }),
  create: (formData) => unwrap(api.post('/reports', formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  approveSpot: (id, body) => unwrap(api.post(`/reports/${id}/approve-spot`, body)),
  join: (id, body) => unwrap(api.post(`/reports/${id}/join`, typeof body === 'string' ? { squadName: body } : body || {})),
  leave: (id) => unwrap(api.post(`/reports/${id}/leave`)),
  checkIn: (id, code) => unwrap(api.post(`/reports/${id}/checkin`, { code })),
  submitProof: (id, formData) => unwrap(api.post(`/reports/${id}/proof`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  verify: (id, body) => unwrap(api.post(`/reports/${id}/verify`, body)),
  triggerSos: (id) => unwrap(api.post(`/reports/${id}/sos`)),
  flag: (id, body) => unwrap(api.post(`/reports/${id}/flag`, body)),
  moderate: (id, body) => unwrap(api.post(`/reports/${id}/moderate`, body)),
  react: (id, type) => unwrap(api.post(`/reports/${id}/react`, { type })),
};

export const storeApi = {
  list: (params) => cachedGet('/store', { params, ttlMs: 12000 }),
  categoryStats: () => cachedGet('/store/categories/stats', { ttlMs: 20000 }),
  dropOfDay: () => cachedGet('/store/drop-of-day', { ttlMs: 10000 }),
  mine: () => cachedGet('/store/mine', { ttlMs: 8000 }),
  get: (id) => cachedGet(`/store/${id}`, { ttlMs: 10000 }),
  create: (formData) => unwrap(api.post('/store', formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  remove: (id) => unwrap(api.delete(`/store/${id}`)),
  feature: (id, body) => unwrap(api.post(`/store/${id}/feature`, body)),
  claim: (id, body) => unwrap(api.post(`/store/${id}/claim`, body)),
  confirm: (id, body) => unwrap(api.post(`/store/${id}/confirm`, body || {})),
  cancel: (id) => unwrap(api.post(`/store/${id}/cancel`)),
};

export const charityApi = {
  milestone: () => cachedGet('/charity/milestone', { ttlMs: 12000 }),
  mine: () => cachedGet('/charity/mine', { ttlMs: 10000 }),
  log: (body) => unwrap(api.post('/charity', body)),
  list: (params) => cachedGet('/charity', { params, ttlMs: 10000 }),
  verify: (id, body) => unwrap(api.post(`/charity/${id}/verify`, body)),
  batches: () => cachedGet('/charity/batches', { ttlMs: 12000 }),
  createBatch: (body) => unwrap(api.post('/charity/batches', body)),
  handoverBatch: (id, receiptNote) => unwrap(api.post(`/charity/batches/${id}/handover`, { receiptNote })),
};

export const leaderboardApi = {
  branches: (params) => cachedGet('/leaderboards/branches', { params, ttlMs: 20000 }),
  individuals: (params) => cachedGet('/leaderboards/individuals', { params, ttlMs: 20000 }),
  squads: (params) => cachedGet('/leaderboards/squads', { params, ttlMs: 20000 }),
  turf: (params) => cachedGet('/leaderboards/turf', { params, ttlMs: 20000 }),
};

export const branchApi = {
  dashboard: (params) => cachedGet('/branch/dashboard', { params, ttlMs: 10000 }),
  members: (params) => cachedGet('/branch/members', { params, ttlMs: 15000 }),
};

export const adminApi = {
  overview: () => unwrap(api.get('/admin/overview')),
  monitoring: () => unwrap(api.get('/admin/monitoring')),
  logins: (params) => unwrap(api.get('/admin/logins', { params })),
  users: (params) => unwrap(api.get('/admin/users', { params })),
  updateRole: (id, body) => unwrap(api.patch(`/admin/users/${id}/role`, body)),
  updateStatus: (id, isActive) => unwrap(api.patch(`/admin/users/${id}/status`, { isActive })),
  getSettings: () => unwrap(api.get('/admin/settings')),
  updateSettings: (body) => unwrap(api.patch('/admin/settings', body)),
  adjustPoints: (body) => unwrap(api.post('/admin/points/adjust', body)),
  ledger: (params) => unwrap(api.get('/admin/ledger', { params })),
  verifyLedger: () => unwrap(api.get('/admin/ledger/verify')),
  reconcileLedger: () => unwrap(api.get('/admin/ledger/reconcile')),
  startDoublePoints: (body) => unwrap(api.post('/admin/events/double-points', body)),
  stopDoublePoints: () => unwrap(api.delete('/admin/events/double-points')),
  flaggedReports: () => unwrap(api.get('/admin/reports/flagged')),
};

export const squadsApi = {
  list: () => cachedGet('/squads', { ttlMs: 12000 }),
  mine: () => cachedGet('/squads/mine', { ttlMs: 10000 }),
  create: (body) => unwrap(api.post('/squads', body)),
  apply: (id, message) => unwrap(api.post(`/squads/${id}/apply`, message ? { message } : {})),
  review: (id, body) => unwrap(api.post(`/squads/${id}/review`, body)),
  leave: (id) => unwrap(api.post(`/squads/${id}/leave`)),
};

export const forumApi = {
  list: (params) => cachedGet('/forum', { params, ttlMs: 8000 }),
  create: (body) => unwrap(api.post('/forum', body)),
  reply: (id, body) => unwrap(api.post(`/forum/${id}/reply`, { body })),
  cheer: (id) => unwrap(api.post(`/forum/${id}/cheer`)),
  pin: (id) => unwrap(api.post(`/forum/${id}/pin`)),
  remove: (id) => unwrap(api.delete(`/forum/${id}`)),
};

export const supportApi = {
  mine: () => unwrap(api.get('/support/mine')),
  create: (body) => unwrap(api.post('/support', body)),
  listAll: (params) => unwrap(api.get('/support', { params })),
  respond: (id, body) => unwrap(api.patch(`/support/${id}`, body)),
};
