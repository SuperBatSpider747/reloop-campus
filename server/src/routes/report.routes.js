import { Router } from 'express';
import * as ctrl from '../controllers/report.controller.js';
import { protect, requirePermission, requireRole } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParam, report as v } from '../validators/schemas.js';

const router = Router();
router.use(protect);

router.get('/', validate({ query: v.list }), ctrl.listReports);
router.get('/sos/active', ctrl.activeSos);
router.get('/feed/glowups', validate({ query: v.feed }), ctrl.glowUpFeed);
router.post('/', requirePermission('report:create'), upload.single('photo'), validate({ body: v.create }), ctrl.createReport);

router.get('/:id', validate({ params: idParam }), ctrl.getReport);
router.post('/:id/approve-spot', requireRole(ROLES.ADMIN), validate({ params: idParam, body: v.verify }), ctrl.approveSpot);
router.post('/:id/join', requirePermission('report:join'), validate({ params: idParam, body: v.join }), ctrl.joinSquad);
router.post('/:id/leave', requirePermission('report:join'), validate({ params: idParam }), ctrl.leaveSquad);
router.post('/:id/checkin', requirePermission('report:verify'), validate({ params: idParam, body: v.checkin }), ctrl.checkInVolunteer);
router.post('/:id/proof', requirePermission('report:proof'), validate({ params: idParam }), upload.single('proofPhoto'), validate({ body: v.proof }), ctrl.submitProof);
router.post('/:id/verify', requirePermission('report:verify'), validate({ params: idParam, body: v.verify }), ctrl.verifyCleanup);
router.post('/:id/sos', requirePermission('report:sos'), validate({ params: idParam }), ctrl.triggerSos);
router.post('/:id/flag', requirePermission('report:flag'), validate({ params: idParam, body: v.flag }), ctrl.flagReport);
router.post('/:id/moderate', requirePermission('report:moderate'), validate({ params: idParam, body: v.moderate }), ctrl.moderateReport);
router.post('/:id/react', requirePermission('report:react'), validate({ params: idParam, body: v.react }), ctrl.reactToReport);

export default router;
