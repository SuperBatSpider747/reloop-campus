import { Router } from 'express';
import * as ctrl from '../controllers/points.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { points as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/ledger', validate({ query: v.list }), ctrl.myLedger);
router.get('/summary', ctrl.summary);
router.get('/combo', ctrl.comboStatus);

export default router;
