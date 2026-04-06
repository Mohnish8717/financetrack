/**
 * Request logging middleware.
 * Logs method, path, user (if authenticated), response status, and response time.
 */

const logger = require('../utils/logger');

function requestLogger(req, res, next) {
  const start = Date.now();

  // Attach a listener for when the response finishes
  res.on('finish', () => {
    const duration = Date.now() - start;
    const userId = req.user?.id || 'anonymous';
    logger.info(`${req.method} ${req.originalUrl} → ${res.statusCode} (${duration}ms)`, {
      user: userId,
    });
  });

  next();
}

module.exports = requestLogger;
