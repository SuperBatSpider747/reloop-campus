import { BADGES, AURA_PRIORITY, DEFAULT_TITLE } from '../config/constants.js';

export function computeAura(badges = [], activeTitle = null) {
  const keys = new Set((badges || []).map((b) => b.key));
  const unlockedTitles = AURA_PRIORITY.filter((k) => keys.has(k)).map((k) => BADGES[k].title);
  const auraTitle = activeTitle && unlockedTitles.includes(activeTitle) ? activeTitle : unlockedTitles[0] ?? DEFAULT_TITLE;
  return { auraTitle, unlockedTitles };
}
