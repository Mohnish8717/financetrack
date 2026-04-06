/**
 * Alert controller — list alerts, update status, manage preferences.
 */

const alertService = require('../services/alertService');
const { validateUpdatePreferences } = require('../validators/alertValidator');
const { ValidationError } = require('../utils/errors');
const logger = require('../utils/logger');

const alertController = {
  /** 
   * GET /api/alerts 
   * Enforces pagination and filtering.
   */
  async list(req, res, next) {
    try {
      const { 
        page = 1, 
        limit = 20, 
        status, 
        severity, 
        type 
      } = req.query;

      const filters = { 
        page: parseInt(page, 10), 
        limit: parseInt(limit, 10), 
        status, 
        severity, 
        type 
      };

      const result = await alertService.listAlerts(req.user.id, filters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /** PATCH /api/alerts/:id/read */
  async markRead(req, res, next) {
    try {
      const alert = await alertService.markRead(req.params.id, req.user.id);
      res.json(alert);
    } catch (err) {
      next(err);
    }
  },

  /** PATCH /api/alerts/:id/dismiss */
  async dismiss(req, res, next) {
    try {
      const alert = await alertService.dismiss(req.params.id, req.user.id);
      res.json(alert);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/alerts/preferences */
  async getPreferences(req, res, next) {
    try {
      const prefs = await alertService.getPreferences(req.user.id);
      res.json(prefs);
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/alerts/preferences */
  async updatePreferences(req, res, next) {
    logger.info(`User ${req.user.id} modifying their alert preferences`);
    try {
      const { error, value } = validateUpdatePreferences(req.body);
      if (error) {
        logger.warn(`Alert preferences validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const prefs = await alertService.updatePreferences(req.user.id, value);
      res.json(prefs);
    } catch (err) {
      next(err);
    }
  },

  /** 
   * POST /api/alerts/monthly-summary — manual trigger 
   * SOTA: In a larger app, this would queue a background job.
   */
  async generateMonthlySummary(req, res, next) {
    try {
      const now = new Date();
      const year = parseInt(req.query.year) || now.getFullYear();
      const month = parseInt(req.query.month) || now.getMonth() + 1;

      // SOTA: We return a 202 Accepted if it was a heavy background job.
      // For now, we await it but keep the architecture async.
      const alert = await alertService.generateMonthlySummary(req.user.familyId, year, month);
      res.status(201).json(alert);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = alertController;
