import { Router } from 'express';
import * as ctrl from '../controllers/user.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, user as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.patch('/me', validate({ body: v.updateMe }), ctrl.updateMe);
router.get('/me/wishlist', ctrl.getWishlist);
router.put('/me/wishlist', validate({ body: v.wishlist }), ctrl.setWishlist);
router.get('/:id', validate({ params: idParam }), ctrl.getProfile);

export default router;
