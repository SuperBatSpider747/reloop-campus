import { Router } from 'express';
import * as ctrl from '../controllers/forum.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, forum as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/', validate({ query: v.list }), ctrl.listPosts);
router.post('/', validate({ body: v.create }), ctrl.createPost);
router.post('/:id/reply', validate({ params: idParam, body: v.reply }), ctrl.addReply);
router.post('/:id/cheer', validate({ params: idParam }), ctrl.toggleCheer);
router.post('/:id/pin', validate({ params: idParam }), ctrl.togglePin);
router.delete('/:id', validate({ params: idParam }), ctrl.deletePost);

export default router;
