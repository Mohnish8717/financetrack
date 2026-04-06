/**
 * Shared expense routes.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const sharedExpenseController = require('../controllers/sharedExpenseController');

const router = Router();

router.use(authenticate);

router.post('/', requirePermission('shared-expense:create'), sharedExpenseController.create);
router.get('/', requirePermission('shared-expense:read'), sharedExpenseController.list);
router.get('/settlements', requirePermission('shared-expense:read'), sharedExpenseController.listSettlements);
router.get('/balances', requirePermission('shared-expense:read'), sharedExpenseController.getBalances);
router.patch('/settlements/:id/pay', requirePermission('shared-expense:settle'), sharedExpenseController.settlePayment);

module.exports = router;
