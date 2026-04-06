/**
 * Dashboard routes.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const dashboardController = require('../controllers/dashboardController');

const router = Router();

router.use(authenticate);

router.get('/overview', requirePermission('dashboard:overview'), dashboardController.overview);
router.get('/categories', requirePermission('dashboard:category'), dashboardController.categoryBreakdown);
router.get('/trends', requirePermission('dashboard:trends'), dashboardController.trends);
router.get('/net-worth', requirePermission('dashboard:networth'), dashboardController.netWorth);

module.exports = router;
