/**
 * Dashboard controller — aggregated financial analytics.
 */

const analyticsService = require('../services/analyticsService');

const dashboardController = {
  /** GET /api/dashboard/overview?period=YYYY-MM */
  overview(req, res, next) {
    try {
      const data = analyticsService.getOverview(req.user, req.query.period);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/dashboard/categories?period=YYYY-MM */
  categoryBreakdown(req, res, next) {
    try {
      const data = analyticsService.getCategoryBreakdown(req.user, req.query.period);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/dashboard/trends?months=6 */
  trends(req, res, next) {
    try {
      const months = parseInt(req.query.months) || 6;
      const data = analyticsService.getMonthlyTrends(req.user, months);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/dashboard/net-worth */
  netWorth(req, res, next) {
    try {
      const data = analyticsService.getNetWorth(req.user);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = dashboardController;
