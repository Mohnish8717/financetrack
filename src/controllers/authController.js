/**
 * Auth controller — handles signup, login, and invitation acceptance.
 */

const userService = require('../services/userService');
const { validateSignup, validateLogin, validateAcceptInvitation } = require('../validators/userValidator');
const { ValidationError } = require('../utils/errors');
const logger = require('../utils/logger');

const authController = {
  /** POST /api/auth/signup */
  async signup(req, res, next) {
    logger.info(`Received signup request for email: ${req.body.email}`);
    try {
      const { error, value } = validateSignup(req.body);
      if (error) {
        logger.warn(`Signup validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const result = await userService.signup(value);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/auth/login */
  async login(req, res, next) {
    logger.info(`Received login attempt for email: ${req.body.email}`);
    try {
      const { error, value } = validateLogin(req.body);
      if (error) {
        logger.warn(`Login validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const result = await userService.login(value);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/auth/accept-invitation */
  async acceptInvitation(req, res, next) {
    logger.info(`Received invitation acceptance request for token: ${req.params.token}`);
    try {
      const { token } = req.params;
      const { error, value } = validateAcceptInvitation(req.body);
      if (error) {
        logger.warn(`Invitation acceptance validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const result = await userService.acceptInvitation(token, value);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = authController;
