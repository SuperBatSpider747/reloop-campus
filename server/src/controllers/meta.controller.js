import {
  AURA_PRIORITY,
  BADGES,
  BRANCHES,
  CHARITY_CATEGORIES,
  DEFAULT_TITLE,
  FOOD_TYPES,
  ITEM_CONDITIONS,
  KUDOS,
  PRIORITIES,
  ROLES,
  STORE_CATEGORIES,
  ZONES,
} from "../config/constants.js";
import { PERMISSIONS } from "../config/permissions.js";
import { getSettings, publicSettings } from "../services/settings.service.js";
import { send } from "../utils/http.js";

/** Everything the client needs to render forms, badges & countdowns — incl. serverTime for clock sync. */
export async function meta(_req, res) {
  const s = await getSettings();
  send(res, {
    serverTime: new Date().toISOString(),
    roles: Object.values(ROLES),
    branches: BRANCHES,
    zones: ZONES,
    priorities: PRIORITIES,
    kudos: KUDOS,
    storeCategories: STORE_CATEGORIES,
    itemConditions: ITEM_CONDITIONS,
    charityCategories: CHARITY_CATEGORIES,
    foodTypes: FOOD_TYPES.map((t) => ({
      id: t,
      approved: s.charity.approvedFoodTypes.includes(t),
    })),
    badges: AURA_PRIORITY.map((key) => ({ key, ...BADGES[key] })),
    defaultTitle: DEFAULT_TITLE,
    permissions: PERMISSIONS,
    rules: publicSettings(s),
  });
}

export const health = (_req, res) =>
  send(res, {
    status: "ok",
    uptime: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
