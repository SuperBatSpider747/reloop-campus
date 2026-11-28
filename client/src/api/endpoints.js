import { api } from './client';

const unwrap = (promise) => promise.then((r) => r.data);

export const metaApi = {
  get: () => unwrap(api.get('/meta')),
  health: () => unwrap(api.get('/health')),
};

export const authApi = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  me: () => unwrap(api.get('/auth/me')),
};

export const userApi = {
  updateMe: (body) => unwrap(api.patch('/users/me', body)),
  getWishlist: () => unwrap(api.get('/users/me/wishlist')),
  setWishlist: (keywords) => unwrap(api.put('/users/me/wishlist', { keywords })),
  profile: (id) => unwrap(api.get(`/users/${id}`)),
};

export const pointsApi = {
  summary: () => unwrap(api.get('/points/summary')),
  combo: () => unwrap(api.get('/points/combo')),
  ledger: (params) => unwrap(api.get('/points/ledger', { params })),
};

export const acpApi = {
  gauge: () => unwrap(api.get('/acp/gauge')),
  history: () => unwrap(api.get('/acp/history')),
  convert: (acp) => unwrap(api.post('/acp/convert', { acp })),
};

export const notificationsApi = {
  list: (params) => unwrap(api.get('/notifications', { params })),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.patch('/notifications/read-all')),
};

export const reportsApi = {
  list: (params) => unwrap(api.get('/reports', { params })),
  activeSos: () => unwrap(api.get('/reports/sos/active')),
  glowUps: (params) => unwrap(api.get('/reports/feed/glowups', { params })),
  create: (formData) => unwrap(api.post('/reports', formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  join: (id, squadName) => unwrap(api.post(`/reports/${id}/join`, squadName ? { squadName } : {})),
  leave: (id) => unwrap(api.post(`/reports/${id}/leave`)),
  submitProof: (id, formData) => unwrap(api.post(`/reports/${id}/proof`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  verify: (id, body) => unwrap(api.post(`/reports/${id}/verify`, body)),
  triggerSos: (id) => unwrap(api.post(`/reports/${id}/sos`)),
  flag: (id, body) => unwrap(api.post(`/reports/${id}/flag`, body)),
  moderate: (id, body) => unwrap(api.post(`/reports/${id}/moderate`, body)),
  react: (id, type) => unwrap(api.post(`/reports/${id}/react`, { type })),
};

export const storeApi = {
  list: (params) => unwrap(api.get('/store', { params })),
  categoryStats: () => unwrap(api.get('/store/categories/stats')),
  dropOfDay: () => unwrap(api.get('/store/drop-of-day')),
  mine: () => unwrap(api.get('/store/mine')),
  get: (id) => unwrap(api.get(`/store/${id}`)),
  create: (formData) => unwrap(api.post('/store', formData, { headers: { 'Content-Type': 'multipart/form-data' } })),
  remove: (id) => unwrap(api.delete(`/store/${id}`)),
  feature: (id, body) => unwrap(api.post(`/store/${id}/feature`, body)),
  claim: (id, body) => unwrap(api.post(`/store/${id}/claim`, body)),
  confirm: (id, body) => unwrap(api.post(`/store/${id}/confirm`, body || {})),
  cancel: (id) => unwrap(api.post(`/store/${id}/cancel`)),
};

export const charityApi = {
  milestone: () => unwrap(api.get('/charity/milestone')),
  mine: () => unwrap(api.get('/charity/mine')),
  log: (body) => unwrap(api.post('/charity', body)),
  list: (params) => unwrap(api.get('/charity', { params })),
  verify: (id, body) => unwrap(api.post(`/charity/${id}/verify`, body)),
  batches: () => unwrap(api.get('/charity/batches')),
  createBatch: (body) => unwrap(api.post('/charity/batches', body)),
  handoverBatch: (id, receiptNote) => unwrap(api.post(`/charity/batches/${id}/handover`, { receiptNote })),
};

export const leaderboardApi = {
  branches: (params) => unwrap(api.get('/leaderboards/branches', { params })),
  individuals: (params) => unwrap(api.get('/leaderboards/individuals', { params })),
  squads: (params) => unwrap(api.get('/leaderboards/squads', { params })),
  turf: (params) => unwrap(api.get('/leaderboards/turf', { params })),
};

export const branchApi = {
  dashboard: (params) => unwrap(api.get('/branch/dashboard', { params })),
  members: (params) => unwrap(api.get('/branch/members', { params })),
};

export const adminApi = {
  overview: () => unwrap(api.get('/admin/overview')),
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
