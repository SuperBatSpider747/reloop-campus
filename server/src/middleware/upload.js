import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

// Store uploaded photos in memory and persist as self-contained Data URIs in MongoDB
// so photos survive Fly.io container restarts and redeploys with zero broken links.
const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: { fileSize: Math.min(env.maxUploadMb, 3) * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => (MIME_EXT[file.mimetype] ? cb(null, true) : cb(new AppError('Only JPG, PNG or WEBP images 📸', 400))),
});

export const fileUrl = (file) => {
  if (!file?.buffer?.length) throw new AppError('A valid image photo is required 📸', 400);
  return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
};

export function cleanupUploads() {
  // Memory storage requires no disk cleanup
}
