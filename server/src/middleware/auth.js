import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { can } from '../config/permissions.js';
import { ROLES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';

export const signToken = (user, opts = {}) =>
  jwt.sign(
    { sub: String(user._id), role: user.role, ...(opts.demo ? { demo: true } : {}) },
    env.jwtSecret,
    { expiresIn: opts.demo ? '2h' : env.jwtExpiresIn },
  );

export async function protect(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Log in first — the planet can wait 5 seconds 🌱', 401);

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Session expired — log in again 🔑', 401);
  }

  const user = await User.findById(payload.sub).select('name email role branch isActive avatar');
  if (!user || !user.isActive) throw new AppError('Account not found or suspended', 401);
  req.user = user;
  req.isDemo = Boolean(payload.demo);

  // Strict read-only guard for generic student demo preview sessions
  if (req.isDemo && req.method !== 'GET') {
    throw new AppError('Demo Preview is read-only — sign in or create a student account to make live changes 🌱', 403);
  }
  next();
}

/** Passes if the user holds ANY of the given permissions. */
export const requirePermission = (...permissions) => (req, _res, next) => {
  if (!req.user) throw new AppError('Not authenticated', 401);
  if (!permissions.some((p) => can(req.user.role, p))) {
    throw new AppError(`Your role (${req.user.role}) can't do that 🙅`, 403);
  }
  next();
};

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) throw new AppError('Forbidden for your role', 403);
  next();
};

/** Branch-scoped authority: admins everywhere, incharges only inside their own branch. */
export function assertBranchAuthority(user, branches, message = 'That is outside your branch turf 🚧') {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.INCHARGE && branches.filter(Boolean).includes(user.branch)) return;
  throw new AppError(message, 403);
}
