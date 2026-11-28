import { Router } from 'express';
import * as ctrl from '../controllers/branch.controller.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { branch as v } from '../validators/schemas.js';

const router = Router();
router.use(protect, requirePermission('branch:dashboard'));

router.get('/dashboard', validate({ query: v.query }), ctrl.dashboard);
router.get('/members', validate({ query: v.query }), ctrl.members);

export default router;
