/**
 * Transaction routes — CRUD, search, CSV import.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const transactionController = require('../controllers/transactionController');

const router = Router();

router.use(authenticate);

router.post('/', requirePermission('transaction:create'), transactionController.create);
router.get('/', requirePermission('transaction:read:own'), transactionController.list);
router.get('/:id', requirePermission('transaction:read:own'), transactionController.getById);
router.put('/:id', requirePermission('transaction:update:own'), transactionController.update);
router.delete('/:id', requirePermission('transaction:delete:own'), transactionController.delete);
router.post(
  '/import',
  requirePermission('transaction:import'),
  transactionController.uploadMiddleware,
  transactionController.import,
);

module.exports = router;
