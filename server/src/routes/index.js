import { Router } from 'express';
import { health, meta } from '../controllers/meta.controller.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import reportRoutes from './report.routes.js';
import storeRoutes from './store.routes.js';
import charityRoutes from './charity.routes.js';
import acpRoutes from './acp.routes.js';
import pointsRoutes from './points.routes.js';
import leaderboardRoutes from './leaderboard.routes.js';
import branchRoutes from './branch.routes.js';
import adminRoutes from './admin.routes.js';
import notificationRoutes from './notification.routes.js';

const router = Router();

router.get('/health', health);
router.get('/meta', meta);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/reports', reportRoutes);
router.use('/store', storeRoutes);
router.use('/charity', charityRoutes);
router.use('/acp', acpRoutes);
router.use('/points', pointsRoutes);
router.use('/leaderboards', leaderboardRoutes);
router.use('/branch', branchRoutes);
router.use('/admin', adminRoutes);
router.use('/notifications', notificationRoutes);

export default router;
