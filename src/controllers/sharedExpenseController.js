/**
 * Shared expense controller — create splits, list settlements, settle up.
 */

const sharedExpenseService = require('../services/sharedExpenseService');
const { ValidationError } = require('../utils/errors');
const Joi = require('joi');
const logger = require('../utils/logger');

const createSharedExpenseSchema = Joi.object({
  transactionId: Joi.string().optional(),
  amount: Joi.number().positive().optional(),
  description: Joi.string().optional(),
  category: Joi.string().optional(),
  date: Joi.string().optional(),
  paidByUserId: Joi.string().optional(),
  splitType: Joi.string().valid('EQUAL', 'PROPORTIONAL', 'CUSTOM').optional().default('EQUAL'),
  participants: Joi.array().items(Joi.object({
    userId: Joi.string().required(),
    share: Joi.number().positive().optional(),
  })).min(2).optional(),
});

const sharedExpenseController = {
  /** POST /api/shared-expenses */
  create(req, res, next) {
    logger.info(`Received shared expense creation request by user ${req.user.id}`);
    try {
      const { error, value } = createSharedExpenseSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
      if (error) {
        logger.warn(`Shared expense validation failed: ${JSON.stringify(error)}`);
        const details = error.details.map(d => ({ field: d.path.join('.'), message: d.message.replace(/"/g, '') }));
        throw new ValidationError(details);
      }

      const result = sharedExpenseService.create({
        ...value,
        familyId: req.user.familyId,
        paidByUserId: value.paidByUserId || req.user.id,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/shared-expenses */
  list(req, res, next) {
    try {
      const filters = {};
      if (req.query.isSettled !== undefined) filters.isSettled = req.query.isSettled === 'true';

      const expenses = sharedExpenseService.list(req.user.familyId, filters);
      res.json(expenses);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/shared-expenses/settlements */
  listSettlements(req, res, next) {
    try {
      const filters = {};
      if (req.query.status) filters.status = req.query.status;
      if (req.query.userId) filters.userId = req.query.userId;

      const settlements = sharedExpenseService.listSettlements(req.user.familyId, filters);
      res.json(settlements);
    } catch (err) {
      next(err);
    }
  },

  /** PATCH /api/shared-expenses/settlements/:id/pay */
  settlePayment(req, res, next) {
    try {
      const settlement = sharedExpenseService.settlePayment(req.params.id, req.user.id);
      res.json(settlement);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/shared-expenses/balances */
  getBalances(req, res, next) {
    try {
      const summary = sharedExpenseService.getBalanceSummary(req.user.familyId);
      res.json(summary);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = sharedExpenseController;
