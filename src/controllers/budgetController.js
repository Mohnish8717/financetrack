/**
 * Budget controller — CRUD for budgets.
 */

const budgetService = require('../services/budgetService');
const { validateCreateBudget, validateUpdateBudget } = require('../validators/budgetValidator');
const { ValidationError } = require('../utils/errors');
const { getPeriodBounds } = require('../utils/helpers');
const logger = require('../utils/logger');

const budgetController = {
  /** POST /api/budgets */
  create(req, res, next) {
    logger.info(`Received budget creation request for family ${req.user.familyId}`);
    try {
      if (req.body.period && (!req.body.startDate || !req.body.endDate)) {
        try {
          const today = new Date().toISOString().slice(0, 10);
          const bounds = getPeriodBounds(req.body.period, today);
          req.body.startDate = req.body.startDate || bounds.start;
          req.body.endDate = req.body.endDate || bounds.end;
        } catch (e) {
          // If period is invalid, getPeriodBounds might throw. Let Joi handle validation errors.
        }
      }

      const { error, value } = validateCreateBudget(req.body);
      if (error) {
        logger.warn(`Budget creation validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const budget = budgetService.create(req.user.familyId, value);
      res.status(201).json(budget);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/budgets */
  list(req, res, next) {
    try {
      const filters = {};
      if (req.query.category) filters.category = req.query.category;
      if (req.query.isActive !== undefined) filters.isActive = req.query.isActive === 'true';
      if (req.query.period) filters.period = req.query.period;

      const budgets = budgetService.list(req.user.familyId, filters);
      res.json(budgets);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/budgets/:id */
  getById(req, res, next) {
    try {
      const budget = budgetService.getById(req.params.id, req.user.familyId);
      res.json(budget);
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/budgets/:id */
  update(req, res, next) {
    try {
      if (req.body.period && (!req.body.startDate || !req.body.endDate)) {
        try {
          const today = new Date().toISOString().slice(0, 10);
          const bounds = getPeriodBounds(req.body.period, today);
          req.body.startDate = req.body.startDate || bounds.start;
          req.body.endDate = req.body.endDate || bounds.end;
        } catch (e) {}
      }

      const { error, value } = validateUpdateBudget(req.body);
      if (error) throw new ValidationError(error);

      const budget = budgetService.update(req.params.id, req.user.familyId, value);
      res.json(budget);
    } catch (err) {
      next(err);
    }
  },

  /** DELETE /api/budgets/:id?mode=archive|purge */
  deactivate(req, res, next) {
    const { mode } = req.query;
    try {
      let result;
      if (mode === 'purge') {
        result = budgetService.hardDelete(req.params.id, req.user.familyId);
      } else {
        result = budgetService.deactivate(req.params.id, req.user.familyId);
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = budgetController;
