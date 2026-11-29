import { Router } from 'express';
import * as ctrl from '../controllers/charity.controller.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { cacheResponse } from '../middleware/cache.js';
import { validate } from '../middleware/validate.js';
import { idParam, charity as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/milestone', cacheResponse(15), ctrl.milestone);
router.get('/mine', ctrl.myDrops);
router.post('/', requirePermission('charity:log'), validate({ body: v.log }), ctrl.logDrop);
router.get('/', requirePermission('charity:verify'), validate({ query: v.list }), ctrl.listDrops);
router.post('/:id/verify', requirePermission('charity:verify'), validate({ params: idParam, body: v.verify }), ctrl.verifyDrop);

router.get('/batches', requirePermission('charity:batch'), ctrl.listBatches);
router.post('/batches', requirePermission('charity:batch'), validate({ body: v.batch }), ctrl.createBatch);
router.post('/batches/:id/handover', requirePermission('charity:batch'), validate({ params: idParam, body: v.handover }), ctrl.handoverBatch);

export default router;
