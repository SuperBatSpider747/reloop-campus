import User from '../models/User.js';
import LoginEvent from '../models/LoginEvent.js';
import { env } from '../config/env.js';
import { ROLES, TX } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { send } from '../utils/http.js';
import { signToken } from '../middleware/auth.js';
import { parseClientMeta } from '../middleware/metrics.js';
import { applyTx } from '../services/ledger.service.js';
import { getSettings } from '../services/settings.service.js';
import { serializeMe } from '../services/profile.service.js';

export async function register(req, res) {
  const { name, email, password, branch } = req.body;
  if (env.campusEmailDomain && !email.endsWith(`@${env.campusEmailDomain}`)) {
    throw new AppError(`Use your @${env.campusEmailDomain} email to join`, 400);
  }
  if (await User.exists({ email })) throw new AppError('That email is already in the loop — try logging in', 409);

  const client = parseClientMeta(req);
  const now = new Date();
  const user = await User.create({
    name,
    email,
    password,
    branch,
    role: ROLES.STUDENT,
    loginCount: 1,
    lastLoginAt: now,
    lastSeenAt: now,
    lastLoginIp: client.ip,
    lastDevice: client.summary,
  });

  const s = await getSettings();
  if (s.cp.signupBonus > 0) {
    await applyTx({ userId: user._id, amount: s.cp.signupBonus, type: TX.SIGNUP_BONUS, note: 'Welcome to the loop 🌱' });
  }

  await LoginEvent.create({
    user: user._id,
    email: user.email,
    role: user.role,
    branch: user.branch,
    eventType: 'register',
    reason: 'New student account created',
    ip: client.ip,
    userAgent: client.userAgent,
    device: client.device,
    browser: client.browser,
    os: client.os,
  }).catch(() => {});

  send(res, { token: signToken(user), user: await serializeMe(user._id) }, 201);
}

export async function login(req, res) {
  const { email, password } = req.body;
  const client = parseClientMeta(req);
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    await LoginEvent.create({
      user: user?._id ?? null,
      email,
      role: user?.role ?? null,
      branch: user?.branch ?? null,
      eventType: 'login_failed',
      reason: user ? 'Invalid password' : 'Unknown email',
      ip: client.ip,
      userAgent: client.userAgent,
      device: client.device,
      browser: client.browser,
      os: client.os,
    }).catch(() => {});
    throw new AppError('Email or password is off 👀', 401);
  }

  if (!user.isActive) {
    await LoginEvent.create({
      user: user._id,
      email: user.email,
      role: user.role,
      branch: user.branch,
      eventType: 'login_failed',
      reason: 'Suspended account attempted login',
      ip: client.ip,
      userAgent: client.userAgent,
      device: client.device,
      browser: client.browser,
      os: client.os,
    }).catch(() => {});
    throw new AppError('This account is suspended — ping the campus admin', 403);
  }

  const now = new Date();
  await User.updateOne(
    { _id: user._id },
    {
      $inc: { loginCount: 1 },
      $set: { lastSeenAt: now, lastLoginAt: now, lastLoginIp: client.ip, lastDevice: client.summary },
    },
  );

  await LoginEvent.create({
    user: user._id,
    email: user.email,
    role: user.role,
    branch: user.branch,
    eventType: 'login_success',
    reason: 'Authenticated via JWT',
    ip: client.ip,
    userAgent: client.userAgent,
    device: client.device,
    browser: client.browser,
    os: client.os,
  }).catch(() => {});

  send(res, { token: signToken(user), user: await serializeMe(user._id) });
}

export async function demoStudent(_req, res) {
  const user =
    (await User.findOne({ email: 'student@campus.edu', role: ROLES.STUDENT, isActive: true })) ||
    (await User.findOne({ role: ROLES.STUDENT, isActive: true }));
  if (!user) throw new AppError('No demo student profile available right now', 404);
  const profile = await serializeMe(user._id);
  send(res, { token: signToken(user, { demo: true }), user: { ...profile, isDemo: true } });
}

export async function me(req, res) {
  const profile = await serializeMe(req.user._id);
  send(res, { ...profile, isDemo: Boolean(req.isDemo) });
}
