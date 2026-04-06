/**
 * Auth routes — public endpoints (no auth required).
 */

const { Router } = require('express');
const authController = require('../controllers/authController');

const router = Router();

router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.post('/accept-invitation/:token', authController.acceptInvitation);

module.exports = router;
