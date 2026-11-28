import User from '../models/User.js';
import { env } from '../config/env.js';
import { ROLES, TX } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { send } from '../utils/http.js';
import { signToken } from '../middleware/auth.js';
import { applyTx } from '../services/ledger.service.js';
import { getSettings } from '../services/settings.service.js';
import { serializeMe } from '../services/profile.service.js';

export async function register(req, res) {
  const { name, email, password, branch } = req.body;
  if (env.campusEmailDomain && !email.endsWith(`@${env.campusEmailDomain}`)) {
    throw new AppError(`Use your @${env.campusEmailDomain} email to join`, 400);
  }
  if (await User.exists({ email })) throw new AppError('That email is already in the loop — try logging in', 409);

  const user = await User.create({ name, email, password, branch, role: ROLES.STUDENT });
  const s = await getSettings();
  if (s.cp.signupBonus > 0) {
    await applyTx({ userId: user._id, amount: s.cp.signupBonus, type: TX.SIGNUP_BONUS, note: 'Welcome to the loop 🌱' });
  }
  send(res, { token: signToken(user), user: await serializeMe(user._id) }, 201);
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new AppError('Email or password is off 👀', 401);
  if (!user.isActive) throw new AppError('This account is suspended — ping the campus admin', 403);
  await User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } });
  send(res, { token: signToken(user), user: await serializeMe(user._id) });
}

export async function me(req, res) {
  send(res, await serializeMe(req.user._id));
}
