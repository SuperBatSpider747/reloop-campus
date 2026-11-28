import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { send } from '../utils/http.js';
import { computeAura } from '../utils/aura.js';
import { serializeMe, publicProfile } from '../services/profile.service.js';

export async function updateMe(req, res) {
  const patch = { ...req.body };
  if (patch.activeTitle) {
    const user = await User.findById(req.user._id).select('badges').lean();
    const { unlockedTitles } = computeAura(user.badges);
    if (!unlockedTitles.includes(patch.activeTitle)) throw new AppError('You have not unlocked that aura title yet 👀', 400);
  }
  if (patch.wishlist) patch.wishlist = [...new Set(patch.wishlist)];
  await User.updateOne({ _id: req.user._id }, { $set: patch }, { runValidators: true });
  send(res, await serializeMe(req.user._id));
}

export async function getWishlist(req, res) {
  const user = await User.findById(req.user._id).select('wishlist').lean();
  send(res, user.wishlist);
}

export async function setWishlist(req, res) {
  const keywords = [...new Set(req.body.keywords)];
  await User.updateOne({ _id: req.user._id }, { $set: { wishlist: keywords } }, { runValidators: true });
  send(res, keywords);
}

export async function getProfile(req, res) {
  const user = await User.findById(req.params.id);
  if (!user || !user.isActive) throw new AppError('User not found', 404);
  send(res, publicProfile(user));
}
