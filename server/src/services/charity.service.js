import Settings from '../models/Settings.js';
import { ROLES } from '../config/constants.js';
import { addHours } from '../utils/time.js';
import { invalidateSettingsCache } from './settings.service.js';
import { notifyRole } from './notification.service.js';

/**
 * Add verified kits to the Campus Milestone Meter. When the target is hit, exactly one caller
 * wins the atomic rollover and triggers the 24h Campus Double-Points event.
 */
export async function bumpMilestone(kits) {
  if (!kits || kits <= 0) return { triggered: false };
  const updated = await Settings.findOneAndUpdate({ key: 'global' }, { $inc: { 'charity.milestoneCurrent': kits } }, { new: true, upsert: true });
  invalidateSettingsCache();
  const { milestoneTarget: target, milestoneCurrent: current, milestoneCycle: cycle, doublePointHours } = updated.charity;
  if (current < target) return { triggered: false, current, target };

  const now = new Date();
  const until = addHours(now, doublePointHours);
  const won = await Settings.findOneAndUpdate(
    { key: 'global', 'charity.milestoneCycle': cycle, 'charity.milestoneCurrent': { $gte: target } },
    {
      $inc: { 'charity.milestoneCurrent': -target, 'charity.milestoneCycle': 1 },
      $set: { 'events.doublePointsUntil': until, 'events.doublePointsReason': `Charity milestone #${cycle} smashed (${target} kits)` },
      $push: { 'charity.history': { cycle, target, reachedAt: now } },
    },
    { new: true },
  );
  invalidateSettingsCache();
  if (!won) return { triggered: false };

  await notifyRole(ROLES.STUDENT, {
    type: 'milestone',
    title: `🎉 ${target} kits donated — Campus Double-Points is LIVE`,
    body: `Every cleanup, report and charity drop earns 2x CP for the next ${doublePointHours}h. Go go go!`,
  });
  return { triggered: true, until, cycle };
}
