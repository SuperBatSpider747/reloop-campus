import { Router } from 'express';
import * as ctrl from '../controllers/admin.controller.js';
import { protect, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParam, admin as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/overview', requirePermission('settings:manage'), ctrl.overview);
router.get('/monitoring', requirePermission('settings:manage'), ctrl.monitoring);
router.get('/logins', requirePermission('settings:manage'), validate({ query: v.logins }), ctrl.loginLogs);

router.get('/users', requirePermission('users:manage'), validate({ query: v.users }), ctrl.listUsers);
router.patch('/users/:id/role', requirePermission('users:manage'), validate({ params: idParam, body: v.role }), ctrl.updateRole);
router.patch('/users/:id/status', requirePermission('users:manage'), validate({ params: idParam, body: v.status }), ctrl.setUserStatus);

router.get('/settings', requirePermission('settings:manage'), ctrl.getSettingsAdmin);
router.patch('/settings', requirePermission('settings:manage'), validate({ body: v.settings }), ctrl.updateSettings);

router.post('/points/adjust', requirePermission('points:adjust'), validate({ body: v.adjust }), ctrl.adjustPoints);
router.get('/ledger', requirePermission('ledger:audit'), validate({ query: v.ledger }), ctrl.ledger);
router.get('/ledger/verify', requirePermission('ledger:audit'), ctrl.verifyLedger);
router.get('/ledger/reconcile', requirePermission('ledger:audit'), ctrl.reconcile);

router.post('/events/double-points', requirePermission('events:manage'), validate({ body: v.doublePoints }), ctrl.startDoublePoints);
router.delete('/events/double-points', requirePermission('events:manage'), ctrl.stopDoublePoints);

router.get('/reports/flagged', requirePermission('report:moderate'), ctrl.flaggedReports);

export default router;
