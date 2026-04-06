/**
 * Budget routes.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const budgetController = require('../controllers/budgetController');

const router = Router();

router.use(authenticate);

router.post('/', requirePermission('budget:create'), budgetController.create);
router.get('/', requirePermission('budget:read'), budgetController.list);
router.get('/:id', requirePermission('budget:read'), budgetController.getById);
router.put('/:id', requirePermission('budget:update'), budgetController.update);
router.delete('/:id', requirePermission('budget:delete'), budgetController.deactivate);

module.exports = router;
