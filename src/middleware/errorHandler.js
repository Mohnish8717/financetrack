/**
 * Global error handling middleware.
 * Catches all errors thrown/passed via next(err) and returns a consistent JSON response.
 * In production, internal error details are hidden from the client.
 */

const logger = require('../utils/logger');
const env = require('../config/environment');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  // Determine status code
  const statusCode = err.statusCode || 500;

  // Build response body
  const body = {
    status: statusCode,
  };

  // SECURITY: Hide internal error messages in production for 500s
  if (statusCode >= 500 && env.NODE_ENV === 'production') {
    body.error = 'Internal server error';
  } else {
    body.error = err.message || 'Internal server error';
  }

  // Attach field-level details if present (validation errors)
  if (err.details) {
    body.details = err.details;
  }

  // Log server errors (always log full details server-side)
  if (statusCode >= 500) {
    logger.error(err.message, { stack: err.stack });
  } else {
    logger.warn(err.message);
  }

  res.status(statusCode).json(body);
}

module.exports = errorHandler;
