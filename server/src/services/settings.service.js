import Settings from '../models/Settings.js';
import { AppError } from '../utils/AppError.js';

const TTL_MS = 5_000;
let cache = { value: null, at: 0 };

export function invalidateSettingsCache() {
  cache = { value: null, at: 0 };
}

export async function getSettings() {
  if (cache.value && Date.now() - cache.at < TTL_MS) return cache.value;
  const doc = await Settings.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const value = doc.toObject({ virtuals: false });
  delete value.changeLog;
  cache = { value, at: Date.now() };
  return value;
}

export const isDoublePointsActive = (s) => Boolean(s.events?.doublePointsUntil && new Date(s.events.doublePointsUntil) > new Date());

function toDotPaths(obj, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) toDotPaths(value, path, out);
    else out[path] = value;
  }
  return out;
}

export async function updateSettings(patch, adminId) {
  const $set = toDotPaths(patch);
  const paths = Object.keys($set);
  if (!paths.length) throw new AppError('Nothing to update', 400);
  const changes = paths.map((path) => ({ path, value: $set[path] }));
  await Settings.updateOne(
    { key: 'global' },
    { $set, $push: { changeLog: { $each: [{ by: adminId, at: new Date(), changes }], $slice: -50 } } },
    { upsert: true, runValidators: true },
  );
  invalidateSettingsCache();
  return getSettings();
}

export async function setDoublePoints(until, reason) {
  await Settings.updateOne({ key: 'global' }, { $set: { 'events.doublePointsUntil': until, 'events.doublePointsReason': reason } }, { upsert: true });
  invalidateSettingsCache();
  return getSettings();
}

/** Subset safe to expose to every logged-in user (rules transparency). */
export function publicSettings(s) {
  return {
    cp: s.cp,
    sos: s.sos,
    squadMaxSize: s.squadMaxSize,
    store: {
      stealThresholdPct: s.store.stealThresholdPct,
      volunteerDiscountPct: s.store.volunteerDiscountPct,
      dropEarlyAccessMinutes: s.store.dropEarlyAccessMinutes,
      volunteerActiveDays: s.store.volunteerActiveDays,
      minPrice: s.store.minPrice,
      maxPrice: s.store.maxPrice,
    },
    acp: s.acp,
    charity: {
      milestoneTarget: s.charity.milestoneTarget,
      milestoneCurrent: s.charity.milestoneCurrent,
      approvedFoodTypes: s.charity.approvedFoodTypes,
    },
    events: { doublePointsActive: isDoublePointsActive(s), doublePointsUntil: s.events?.doublePointsUntil ?? null, reason: s.events?.doublePointsReason ?? null },
  };
}
