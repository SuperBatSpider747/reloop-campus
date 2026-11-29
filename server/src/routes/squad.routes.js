import { Router } from 'express';
import * as ctrl from '../controllers/squad.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, squad as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/', ctrl.listSquads);
router.get('/mine', ctrl.mySquads);
router.post('/', requireRole('student'), validate({ body: v.create }), ctrl.createSquad);
router.post('/:id/apply', requireRole('student'), validate({ params: idParam, body: v.apply }), ctrl.applyOrJoin);
router.post('/:id/review', validate({ params: idParam, body: v.review }), ctrl.reviewApplication);
router.post('/:id/leave', requireRole('student'), validate({ params: idParam }), ctrl.leaveSquad);

export default router;
