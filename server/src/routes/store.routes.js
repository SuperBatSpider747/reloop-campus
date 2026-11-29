import { Router } from 'express';
import * as ctrl from '../controllers/store.controller.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { cacheResponse } from '../middleware/cache.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParam, store as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/', validate({ query: v.list }), ctrl.listItems);
router.get('/categories', cacheResponse(60), ctrl.categories);
router.get('/categories/stats', cacheResponse(20), ctrl.categoryStats);
router.get('/drop-of-day', ctrl.dropOfDay);
router.get('/mine', ctrl.myStore);
router.post('/', requirePermission('store:list'), upload.array('photos', 4), validate({ body: v.create }), ctrl.createListing);

router.get('/:id', validate({ params: idParam }), ctrl.getItem);
router.patch('/:id', requirePermission('store:list'), validate({ params: idParam, body: v.update }), ctrl.updateListing);
router.delete('/:id', requirePermission('store:list', 'store:moderate'), validate({ params: idParam }), ctrl.deleteListing);
router.post('/:id/feature', requirePermission('store:feature'), validate({ params: idParam, body: v.feature }), ctrl.featureDrop);
router.post('/:id/claim', requirePermission('store:buy'), validate({ params: idParam, body: v.claim }), ctrl.claimItem);
router.post('/:id/confirm', requirePermission('store:buy', 'store:list', 'store:moderate'), validate({ params: idParam, body: v.confirm }), ctrl.confirmHandover);
router.post('/:id/cancel', requirePermission('store:buy', 'store:list', 'store:moderate'), validate({ params: idParam }), ctrl.cancelClaim);

export default router;
