import { env } from '../config/env.js';

const DAY_MS = 86_400_000;
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: env.campusTz, year: 'numeric', month: '2-digit', day: '2-digit' });
const pad = (n) => String(n).padStart(2, '0');

export function campusParts(date = new Date()) {
  const [y, m, d] = fmt.format(date).split('-').map(Number);
  return { y, m, d };
}

export const dayKey = (date = new Date()) => {
  const { y, m, d } = campusParts(date);
  return `${y}-${pad(m)}-${pad(d)}`;
};

export function weekKey(date = new Date()) {
  const { y, m, d } = campusParts(date);
  const t = new Date(Date.UTC(y, m - 1, d));
  const dow = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dow);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t - yearStart) / DAY_MS + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(week)}`;
}

export function semesterKey(date = new Date()) {
  const { y, m } = campusParts(date);
  return `${y}-${m <= 6 ? 'S1' : 'S2'}`;
}

export function semesterStart(date = new Date()) {
  const { y, m } = campusParts(date);
  return new Date(Date.UTC(y, m <= 6 ? 0 : 6, 1));
}

/** Days left in the current ISO week (campus time), including today. */
export function daysLeftInWeek(date = new Date()) {
  const { y, m, d } = campusParts(date);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
  return 8 - dow;
}

export const addMinutes = (date, mins) => new Date(new Date(date).getTime() + mins * 60_000);
export const addHours = (date, hours) => addMinutes(date, hours * 60);
export const daysAgo = (n) => new Date(Date.now() - n * DAY_MS);
export const secondsUntil = (date) => (date ? Math.max(0, Math.floor((new Date(date).getTime() - Date.now()) / 1000)) : 0);

export function periodSince(period) {
  switch (period) {
    case 'week': return daysAgo(7);
    case 'month': return daysAgo(30);
    case 'semester': return semesterStart();
    default: return null;
  }
}
