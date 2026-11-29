import { Router } from 'express';
import * as ctrl from '../controllers/support.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, support as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/mine', ctrl.myTickets);
router.post('/', validate({ body: v.create }), ctrl.createTicket);
router.get('/', requireRole('admin'), validate({ query: v.list }), ctrl.listAllTickets);
router.patch('/:id', requireRole('admin'), validate({ params: idParam, body: v.respond }), ctrl.respondTicket);

export default router;
