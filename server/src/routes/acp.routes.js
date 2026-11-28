import { Router } from 'express';
import * as ctrl from '../controllers/acp.controller.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { acp as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/gauge', ctrl.gauge);
router.get('/history', ctrl.history);
router.post('/convert', requirePermission('acp:convert'), validate({ body: v.convert }), ctrl.convert);

export default router;
