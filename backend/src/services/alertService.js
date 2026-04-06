/**
 * Alert service — implements all 7 alert types with intelligent triggering.
 *
 * Alert Types:
 *  1. BUDGET_THRESHOLD  – spending reaches threshold % of budget
 *  2. BUDGET_EXCEEDED   – spending exceeds budget limit
 *  3. ANOMALY_DETECTION – transaction amount deviates significantly from average
 *  4. MONTHLY_SUMMARY   – month-end spending summary
 *  5. RECURRING_PAYMENT – upcoming recurring payment reminder
 *  6. LOW_BALANCE       – balance drops below user threshold
 *  7. PAYMENT_DUE       – shared expense settlement needed
 */

const Alert = require('../models/Alert');
const AlertPreference = require('../models/AlertPreference');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const RecurringTransaction = require('../models/RecurringTransaction');
const User = require('../models/User');
const { roundCurrency } = require('../utils/helpers');
const env = require('../config/environment');
const logger = require('../utils/logger');

const alertService = {
  // ─── Type 1: Budget Threshold Alert ──────────────────────────────────
  /**
   * Check if spending has reached the alert threshold for any active budget.
   * Creates an alert only once per budget period.
   * @param {string} familyId
   */
  /**
   * Check if spending has reached the alert threshold for any active budget.
   * Creates an alert only once per budget period.
   * @param {string} familyId
   */
  async checkBudgetThresholds(familyId) {
    const budgets = Budget.list(familyId, { isActive: true });
    const familyMembers = User.findByFamilyId(familyId);
    const owner = familyMembers.find(m => m.role === 'OWNER');
    if (!owner) return;

    for (const budget of budgets) {
      const currentSpending = Transaction.sumExpenses(
        familyId, budget.category, budget.startDate, budget.endDate,
      );
      const percentageUsed = roundCurrency((currentSpending / budget.amountLimit) * 100);
      const periodKey = `${budget.id}:${budget.startDate}`;

      // Type 1: Threshold alert (but not exceeded yet)
      if (percentageUsed >= budget.alertThresholdPercentage && percentageUsed < 100) {
        if (!(await Alert.existsForPeriod(familyId, 'BUDGET_THRESHOLD', periodKey))) {
          await Alert.create({
            userId: owner.id,
            familyId,
            type: 'BUDGET_THRESHOLD',
            title: `Budget Alert: ${budget.category}`,
            message: `You've spent $${currentSpending} of $${budget.amountLimit} ${budget.category.toLowerCase()} budget (${percentageUsed}%)`,
            data: { budgetId: budget.id, periodKey, percentageUsed, currentSpending, budgetLimit: budget.amountLimit, category: budget.category },
            severity: 'MEDIUM',
          });
          logger.info(`Budget threshold alert created for ${budget.category}`);
        }
      }

      // Type 2: Budget exceeded alert
      if (percentageUsed >= 100) {
        if (!(await Alert.existsForPeriod(familyId, 'BUDGET_EXCEEDED', periodKey))) {
          const overage = roundCurrency(currentSpending - budget.amountLimit);
          await Alert.create({
            userId: owner.id,
            familyId,
            type: 'BUDGET_EXCEEDED',
            title: `Budget Exceeded: ${budget.category}`,
            message: `You've exceeded your ${budget.category.toLowerCase()} budget by $${overage} (${percentageUsed}%)`,
            data: { budgetId: budget.id, periodKey, percentageUsed, currentSpending, budgetLimit: budget.amountLimit, overage, category: budget.category },
            severity: 'HIGH',
          });
          logger.info(`Budget exceeded alert created for ${budget.category}`);
        }
      }
    }
  },

  // ─── Type 3: Anomaly Detection Alert ─────────────────────────────────
  /**
   * Detect if a transaction amount is anomalously high compared to historical average.
   * Anomaly = amount > average * ANOMALY_MULTIPLIER (default 1.5x)
   * @param {object} transaction - The newly created transaction
   */
  /**
   * Detect if a transaction amount is anomalously high compared to historical average.
   * Anomaly = amount > average * ANOMALY_MULTIPLIER (default 1.5x)
   * @param {object} transaction - The newly created transaction
   */
  async checkAnomaly(transaction) {
    if (transaction.type !== 'EXPENSE') return;

    const stats = Transaction.categoryAverageSpending(
      transaction.familyId, transaction.category, 3,
    );

    // Need at least 3 data points for a meaningful comparison
    if (stats.count < 3) return;

    const threshold = stats.average * env.ANOMALY_MULTIPLIER;
    if (transaction.amount > threshold) {
      const percentageHigher = roundCurrency(((transaction.amount - stats.average) / stats.average) * 100);
      await Alert.create({
        userId: transaction.userId,
        familyId: transaction.familyId,
        type: 'ANOMALY_DETECTION',
        title: `Unusual Spending: ${transaction.category}`,
        message: `Your ${transaction.category.toLowerCase()} spending of $${transaction.amount} is ${percentageHigher}% higher than your average of $${stats.average}`,
        data: {
          transactionId: transaction.id,
          amount: transaction.amount,
          average: stats.average,
          stddev: stats.stddev,
          percentageHigher,
          category: transaction.category,
        },
        severity: 'MEDIUM',
      });
      logger.info(`Anomaly alert created for transaction ${transaction.id}`);
    }
  },

  // ─── Type 4: Monthly Summary Alert ───────────────────────────────────
  /**
   * Generate a monthly spending summary.
   * Can be triggered automatically (cron) or manually.
   */
  async generateMonthlySummary(familyId, year, month) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().slice(0, 10); // last day of month

    const familyMembers = User.findByFamilyId(familyId);
    const owner = familyMembers.find(m => m.role === 'OWNER');
    if (!owner) return null;

    // Get this month's totals
    const monthTotals = Transaction.monthlyTotals(familyId, 2);
    const currentMonth = monthTotals.find(m => m.month === `${year}-${String(month).padStart(2, '0')}`);
    const prevMonthNum = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const previousMonth = monthTotals.find(m => m.month === `${prevYear}-${String(prevMonthNum).padStart(2, '0')}`);

    const income = currentMonth?.income || 0;
    const expenses = currentMonth?.expenses || 0;
    const netSavings = roundCurrency(income - expenses);
    const savingsRate = income > 0 ? roundCurrency((netSavings / income) * 100) : 0;

    let percentageChange = 0;
    if (previousMonth?.expenses > 0) {
      percentageChange = roundCurrency(((expenses - previousMonth.expenses) / previousMonth.expenses) * 100);
    }

    const monthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    const changeDirection = percentageChange >= 0 ? 'up' : 'down';

    const alert = await Alert.create({
      userId: owner.id,
      familyId,
      type: 'MONTHLY_SUMMARY',
      title: `${monthNames[month]} ${year} Summary`,
      message: `${monthNames[month]} Summary: Spent $${expenses}, ${changeDirection} ${Math.abs(percentageChange)}% from ${monthNames[prevMonthNum]}. Saved $${netSavings} (${savingsRate}% savings rate).`,
      data: {
        year, month,
        income, expenses, netSavings, savingsRate,
        percentageChange,
        previousMonthExpenses: previousMonth?.expenses || 0,
      },
      severity: 'LOW',
    });

    return alert;
  },

  // ─── Type 5: Recurring Payment Reminder ──────────────────────────────
  /**
   * Check for recurring payments due in the next 1-2 days and create reminders.
   */
  async checkRecurringPayments(familyId) {
    const dueSoon = RecurringTransaction.findDueSoon(familyId, 2);

    for (const recurring of dueSoon) {
      const periodKey = `recurring:${recurring.id}:${recurring.nextDueDate}`;
      if (!(await Alert.existsForPeriod(familyId, 'RECURRING_PAYMENT', periodKey))) {
        const daysUntil = Math.ceil(
          (new Date(recurring.nextDueDate) - new Date()) / (1000 * 60 * 60 * 24),
        );
        const timeLabel = daysUntil <= 0 ? 'today' : daysUntil === 1 ? 'tomorrow' : `in ${daysUntil} days`;

        await Alert.create({
          userId: recurring.userId,
          familyId,
          type: 'RECURRING_PAYMENT',
          title: `Payment Reminder: ${recurring.description || recurring.category}`,
          message: `Your ${recurring.merchantName || recurring.description || recurring.category} payment ($${recurring.amount}) is due ${timeLabel}`,
          data: {
            recurringTransactionId: recurring.id,
            periodKey,
            amount: recurring.amount,
            nextDueDate: recurring.nextDueDate,
            merchantName: recurring.merchantName,
          },
          severity: 'MEDIUM',
        });
      }
    }
  },

  // ─── Type 6: Low Balance Alert ───────────────────────────────────────
  /**
   * Check if a user's balance is below their set threshold.
   * Balance = total income − total expenses.
   */
  async checkLowBalance(userId, familyId) {
    const user = User.findById(userId);
    if (!user) return;

    const threshold = user.lowBalanceThreshold || env.LOW_BALANCE_THRESHOLD;

    // Calculate all-time balance for the family
    const { getDatabase } = require('../config/database');
    const db = getDatabase();
    const row = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type='INCOME' THEN amount ELSE 0 END), 0) as totalIncome,
        COALESCE(SUM(CASE WHEN type='EXPENSE' THEN amount ELSE 0 END), 0) as totalExpenses
      FROM transactions WHERE familyId = ? AND isDeleted = 0
    `).get(familyId);

    const balance = roundCurrency(row.totalIncome - row.totalExpenses);

    if (balance < threshold) {
      // Only create if no recent low balance alert (within last 24h)
      const periodKey = `low-balance:${userId}:${new Date().toISOString().slice(0, 10)}`;
      if (!(await Alert.existsForPeriod(familyId, 'LOW_BALANCE', periodKey))) {
        await Alert.create({
          userId,
          familyId,
          type: 'LOW_BALANCE',
          title: 'Low Balance Warning',
          message: `Your balance ($${balance}) is below your minimum threshold ($${threshold})`,
          data: { periodKey, balance, threshold, difference: roundCurrency(threshold - balance) },
          severity: 'HIGH',
        });
      }
    }
  },

  // ─── Type 7: Payment Due Alert (Shared Expenses) ────────────────────
  /**
   * Create alerts for shared expense settlements.
   */
  async createPaymentDueAlert(settlement, sharedExpense) {
    const payer = User.findById(settlement.payerId);
    const payee = User.findById(settlement.payeeId);
    if (!payer || !payee) return;

    await Alert.create({
      userId: settlement.payerId,
      familyId: settlement.familyId,
      type: 'PAYMENT_DUE',
      title: 'Payment Due',
      message: `You owe ${payee.firstName} $${settlement.amount} for shared expense`,
      data: {
        settlementId: settlement.id,
        sharedExpenseId: sharedExpense.id,
        payerId: settlement.payerId,
        payeeId: settlement.payeeId,
        amount: settlement.amount,
      },
      severity: 'MEDIUM',
    });
  },

  // ─── Alert Management ───────────────────────────────────────────────
  /**
   * List alerts for a user with filtering and pagination.
   */
  async listAlerts(userId, filters = {}) {
    return await Alert.list({ ...filters, userId });
  },

  /** Mark alert as read. */
  async markRead(alertId, userId) {
    const alert = await Alert.findById(alertId);
    if (!alert) throw new (require('../utils/errors').NotFoundError)('Alert');
    if (alert.userId !== userId) throw new (require('../utils/errors').ForbiddenError)();
    return await Alert.markRead(alertId);
  },

  /** Dismiss an alert. */
  async dismiss(alertId, userId) {
    const alert = await Alert.findById(alertId);
    if (!alert) throw new (require('../utils/errors').NotFoundError)('Alert');
    if (alert.userId !== userId) throw new (require('../utils/errors').ForbiddenError)();
    return await Alert.dismiss(alertId);
  },

  /** Get alert preferences. */
  getPreferences(userId) {
    return AlertPreference.getOrCreate(userId);
  },

  /** Update alert preferences. */
  updatePreferences(userId, data) {
    return AlertPreference.update(userId, data);
  },

  /**
   * Run all periodic alert checks for a family.
   * Called after transaction creation or on schedule.
   */
  async runAlertChecks(userId, familyId) {
    try {
      await alertService.checkBudgetThresholds(familyId);
      await alertService.checkRecurringPayments(familyId);
      await alertService.checkLowBalance(userId, familyId);
    } catch (err) {
      logger.error('Error running alert checks', { error: err.message });
    }
  },
};

module.exports = alertService;
