import ForumPost from '../models/ForumPost.js';
import { ROLES } from '../config/constants.js';
import { AppError, assert } from '../utils/AppError.js';
import { send, pageMeta, skipFor, isStaff, sameId, escapeRegex } from '../utils/http.js';

const POP = [
  { path: 'author', select: 'name role branch avatar badges activeTitle' },
  { path: 'replies.author', select: 'name role branch avatar' },
];

function shape(doc, viewerId) {
  const p = doc.toJSON();
  const cheers = p.cheers || [];
  return {
    ...p,
    cheerCount: cheers.length,
    cheeredByMe: viewerId ? cheers.some((id) => sameId(id, viewerId)) : false,
    replyCount: p.replies?.length ?? 0,
    cheers: undefined,
  };
}

export async function listPosts(req, res) {
  const { page, limit, channel, q } = req.query;
  const filter = {};
  if (channel) filter.channel = channel;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ title: rx }, { body: rx }, { tags: rx }];
  }
  const [items, total] = await Promise.all([
    ForumPost.find(filter).sort({ pinned: -1, createdAt: -1 }).skip(skipFor(page, limit)).limit(limit).populate(POP),
    ForumPost.countDocuments(filter),
  ]);
  send(res, items.map((p) => shape(p, req.user._id)), 200, pageMeta(page, limit, total));
}

export async function createPost(req, res) {
  const { title, body, channel, tags } = req.body;
  const post = await ForumPost.create({
    author: req.user._id,
    channel,
    title,
    body,
    tags: [...new Set(tags || [])].slice(0, 5),
  });
  await post.populate(POP);
  send(res, shape(post, req.user._id), 201);
}

export async function addReply(req, res) {
  const post = await ForumPost.findById(req.params.id);
  if (!post) throw new AppError('Post not found', 404);
  post.replies.push({ author: req.user._id, body: req.body.body, createdAt: new Date() });
  await post.save();
  await post.populate(POP);
  send(res, shape(post, req.user._id), 201);
}

export async function toggleCheer(req, res) {
  const uid = req.user._id;
  const post = await ForumPost.findById(req.params.id).select('cheers');
  if (!post) throw new AppError('Post not found', 404);
  const has = post.cheers.some((c) => sameId(c, uid));
  await ForumPost.updateOne(
    { _id: post._id },
    has ? { $pull: { cheers: uid } } : { $addToSet: { cheers: uid } },
  );
  const fresh = await ForumPost.findById(post._id).select('cheers').lean();
  send(res, { cheeredByMe: !has, cheerCount: fresh.cheers.length });
}

export async function togglePin(req, res) {
  assert(isStaff(req.user), 'Only staff can pin posts', 403);
  const post = await ForumPost.findById(req.params.id);
  if (!post) throw new AppError('Post not found', 404);
  post.pinned = !post.pinned;
  await post.save();
  await post.populate(POP);
  send(res, shape(post, req.user._id));
}

export async function deletePost(req, res) {
  const post = await ForumPost.findById(req.params.id);
  if (!post) throw new AppError('Post not found', 404);
  assert(sameId(post.author, req.user._id) || req.user.role === ROLES.ADMIN, 'Not allowed to delete this post', 403);
  await ForumPost.deleteOne({ _id: post._id });
  send(res, { deleted: true });
}
