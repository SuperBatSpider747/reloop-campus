import { Router } from 'express';
import * as ctrl from '../controllers/leaderboard.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { leaderboard as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/branches', validate({ query: v.query }), ctrl.branches);
router.get('/individuals', validate({ query: v.query }), ctrl.individuals);
router.get('/squads', validate({ query: v.query }), ctrl.squads);
router.get('/turf', validate({ query: v.query }), ctrl.turf);

export default router;
