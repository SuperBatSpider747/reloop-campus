import User from '../models/User.js';
import { permissionsFor } from '../config/permissions.js';
import { branchInfo } from '../config/constants.js';
import { weekKey } from '../utils/time.js';
import { isComboActive } from './ledger.service.js';

export async function serializeMe(userId) {
  const user = await User.findById(userId);
  if (!user) return null;
  const json = user.toJSON();
  const wk = weekKey();
  const combo = user.combo?.weekKey === wk ? user.combo : { cleanup: false, listing: false, charity: false, completedAt: null };
  return {
    ...json,
    branchInfo: branchInfo(user.branch),
    permissions: permissionsFor(user.role),
    combo: {
      weekKey: wk,
      cleanup: combo.cleanup,
      listing: combo.listing,
      charity: combo.charity,
      completedAt: combo.completedAt,
      boostActive: isComboActive(user),
    },
  };
}

export function publicProfile(user) {
  const json = typeof user.toJSON === 'function' ? user.toJSON() : user;
  return {
    _id: json._id,
    name: json.name,
    role: json.role,
    branch: json.branch,
    branchInfo: branchInfo(json.branch),
    avatar: json.avatar,
    auraTitle: json.auraTitle,
    unlockedTitles: json.unlockedTitles,
    badges: json.badges,
    stats: json.stats,
    streak: { current: json.streak?.current ?? 0, longest: json.streak?.longest ?? 0 },
    lifetimeCp: json.lifetimeCp,
    acpEarned: json.acpEarned,
    createdAt: json.createdAt,
  };
}
