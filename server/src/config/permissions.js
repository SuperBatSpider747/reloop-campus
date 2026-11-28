import { ROLES } from './constants.js';

const { STUDENT, INCHARGE, ADMIN } = ROLES;
const ALL = [STUDENT, INCHARGE, ADMIN];
const STAFF = [INCHARGE, ADMIN];

// Single source of truth for RBAC. Staff never earn CP (no conflict of interest when verifying).
export const PERMISSIONS = Object.freeze({
  'report:create': ALL,
  'report:join': [STUDENT],
  'report:proof': [STUDENT],
  'report:react': ALL,
  'report:verify': STAFF,
  'report:flag': STAFF,
  'report:sos': STAFF,
  'report:moderate': [ADMIN],

  'store:list': [STUDENT],
  'store:buy': [STUDENT],
  'store:feature': [ADMIN],
  'store:moderate': [ADMIN],

  'charity:log': [STUDENT],
  'charity:verify': STAFF,
  'charity:batch': [ADMIN],

  'acp:convert': [STUDENT],

  'branch:dashboard': STAFF,

  'users:manage': [ADMIN],
  'settings:manage': [ADMIN],
  'ledger:audit': [ADMIN],
  'points:adjust': [ADMIN],
  'events:manage': [ADMIN],
});

export const can = (role, permission) => PERMISSIONS[permission]?.includes(role) ?? false;
export const permissionsFor = (role) => Object.keys(PERMISSIONS).filter((p) => can(role, p));
