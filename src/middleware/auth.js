/**
 * JWT Authentication middleware.
 * Verifies the Bearer token and attaches the full user record to req.user.
 */

const jwt = require('jsonwebtoken');
const env = require('../config/environment');
const { getDatabase } = require('../config/database');
const { UnauthorizedError } = require('../utils/errors');

/**
 * Middleware: authenticate
 * Reads Authorization header, verifies JWT, loads user from DB.
 */
function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET);

    const db = getDatabase();
    // SECURITY: Explicitly exclude passwordHash from req.user
    const user = db.prepare(
      'SELECT id, email, firstName, lastName, role, familyId, status, lowBalanceThreshold, createdAt, updatedAt FROM users WHERE id = ? AND status = ?'
    ).get(decoded.userId, 'ACTIVE');
    if (!user) {
      throw new UnauthorizedError('User not found or inactive');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      next(new UnauthorizedError('Invalid or expired token'));
    } else {
      next(err);
    }
  }
}

/**
 * Generate a JWT for a given user.
 * @param {object} user - Must have id, email, role, familyId
 * @returns {string} signed JWT
 */
function generateToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role, familyId: user.familyId },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );
}

module.exports = { authenticate, generateToken };
