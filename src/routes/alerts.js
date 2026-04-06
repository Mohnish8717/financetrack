/**
 * Alert routes.
 */

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const alertController = require('../controllers/alertController');
const rateLimit = require('express-rate-limit');

const router = Router();

// Rate limiting only for write operations (prevent alert spam/abuse)
const alertWriteLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 60,              // 60 write requests per minute - plenty for normal use
  message: { error: 'Too many requests to the alert system, please try again later', status: 429 },
});

router.use(authenticate);

// Read routes - NO rate limiting (safe, called frequently by Dashboard)
router.get('/', requirePermission('alert:read'), alertController.list);
router.get('/preferences', requirePermission('alert:preferences'), alertController.getPreferences);

// Write routes - rate limited
router.patch('/:id/read', alertWriteLimiter, requirePermission('alert:update'), alertController.markRead);
router.patch('/:id/dismiss', alertWriteLimiter, requirePermission('alert:update'), alertController.dismiss);
router.put('/preferences', alertWriteLimiter, requirePermission('alert:preferences'), alertController.updatePreferences);
router.post('/monthly-summary', alertWriteLimiter, requirePermission('alert:update'), alertController.generateMonthlySummary);

module.exports = router;
