/**
 * Budget service — create, read, update, deactivate budgets.
 * Calculates actual spending against budget limits.
 */

const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { NotFoundError, ConflictError } = require('../utils/errors');
const { roundCurrency, getPeriodBounds } = require('../utils/helpers');
const logger = require('../utils/logger');

const budgetService = {
  /**
   * Create a new budget (OWNER only — enforced by RBAC middleware).
   */
  create(familyId, data) {
    const existing = Budget.list(familyId, { category: data.category, isActive: true });
    if (existing.length > 0) {
      logger.warn(`Duplicate budget creation attempt: family ${familyId} already has an active budget for ${data.category}`);
      throw new ConflictError(`An active budget for category ${data.category} already exists.`);
    }
    const newBudget = Budget.create({ ...data, familyId });
    logger.info(`Budget successfully created for category ${newBudget.category} (id: ${newBudget.id})`);
    return newBudget;
  },

  /**
   * List budgets with current spending and status calculations.
   * Enriches each budget with:
   *   - currentSpending: total expenses in category during budget period
   *   - percentageUsed: how much of the limit is used
   *   - status: ON_TRACK | AT_LIMIT | EXCEEDED
   */
  list(familyId, filters = {}) {
    const budgets = Budget.list(familyId, filters);
    return budgets.map(b => budgetService._enrichBudget(b));
  },

  /**
   * Get a single budget with spending data.
   * Verifies the budget belongs to the caller's family.
   */
  getById(budgetId, familyId) {
    const budget = Budget.findById(budgetId);
    if (!budget) throw new NotFoundError('Budget');
    if (budget.familyId !== familyId) throw new NotFoundError('Budget');
    return budgetService._enrichBudget(budget);
  },

  /**
   * Update a budget.
   * Verifies the budget belongs to the caller's family.
   */
  update(budgetId, familyId, data) {
    const budget = Budget.findById(budgetId);
    if (!budget) throw new NotFoundError('Budget');
    if (budget.familyId !== familyId) throw new NotFoundError('Budget');
    const updated = Budget.update(budgetId, data);
    return budgetService._enrichBudget(updated);
  },

  /**
   * Deactivate a budget.
   * Verifies the budget belongs to the caller's family.
   */
  deactivate(budgetId, familyId) {
    const budget = Budget.findById(budgetId);
    if (!budget) throw new NotFoundError('Budget');
    if (budget.familyId !== familyId) throw new NotFoundError('Budget');
    return Budget.deactivate(budgetId);
  },

  /**
   * Permanently delete a budget.
   * Verifies the budget belongs to the caller's family.
   */
  hardDelete(budgetId, familyId) {
    const budget = Budget.findById(budgetId);
    if (!budget) throw new NotFoundError('Budget');
    if (budget.familyId !== familyId) throw new NotFoundError('Budget');
    
    Budget.delete(budgetId);
    logger.info(`Budget ${budgetId} permanently deleted by family ${familyId}`);
    return { id: budgetId, deleted: true };
  },

  /**
   * Enrich a budget with spending calculation and status determination.
   * @private
   */
  _enrichBudget(budget) {
    const currentSpending = Transaction.sumExpenses(
      budget.familyId, budget.category, budget.startDate, budget.endDate,
    );
    const percentageUsed = budget.amountLimit > 0
      ? roundCurrency((currentSpending / budget.amountLimit) * 100)
      : 0;

    let status = 'ON_TRACK';
    if (percentageUsed >= 100) status = 'EXCEEDED';
    else if (percentageUsed >= budget.alertThresholdPercentage) status = 'AT_LIMIT';

    return {
      ...budget,
      currentSpending,
      percentageUsed,
      remaining: roundCurrency(budget.amountLimit - currentSpending),
      status,
    };
  },

  /**
   * Get budget status summary for a family (for dashboard).
   * @returns {{ onTrack: number, atLimit: number, exceeded: number }}
   */
  getStatusSummary(familyId) {
    const budgets = budgetService.list(familyId, { isActive: true });
    const summary = { onTrack: 0, atLimit: 0, exceeded: 0 };
    budgets.forEach(b => {
      if (b.status === 'ON_TRACK') summary.onTrack++;
      else if (b.status === 'AT_LIMIT') summary.atLimit++;
      else if (b.status === 'EXCEEDED') summary.exceeded++;
    });
    return summary;
  },
};

module.exports = budgetService;
