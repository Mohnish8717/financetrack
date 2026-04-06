/**
 * User routes — profile, invite, role management.
 * All protected by authentication middleware.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const userController = require('../controllers/userController');

const router = Router();

router.use(authenticate);

router.get('/search', userController.searchUsers);
router.get('/invitations', userController.getInvitations);
router.post('/invitations/:id/reject', userController.rejectInvitation);
router.post('/withdraw', userController.withdrawFromFamily);

router.get('/profile', requirePermission('user:profile:read'), userController.getProfile);
router.patch('/profile', requirePermission('user:profile:update'), userController.updateProfile);
router.post('/invite', requirePermission('user:invite'), userController.inviteMember);
router.patch('/:userId/role', requirePermission('user:manage-roles'), userController.changeRole);
router.get('/family-members', userController.getFamilyMembers);

module.exports = router;
