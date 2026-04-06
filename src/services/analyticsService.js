/**
 * Analytics service — dashboard, category breakdown, trends, net worth.
 * All methods respect role-based data scoping.
 */

const Transaction = require('../models/Transaction');
const { roundCurrency } = require('../utils/helpers');
const budgetService = require('./budgetService');
const Alert = require('../models/Alert');
const { getDatabase } = require('../config/database');

const analyticsService = {
  /**
   * Dashboard overview for a given period.
   * @param {object} user - req.user
   * @param {string} [periodMonth] - YYYY-MM format (defaults to current month)
   */
  getOverview(user, periodMonth) {
    const now = new Date();
    const year = periodMonth ? parseInt(periodMonth.split('-')[0]) : now.getFullYear();
    const month = periodMonth ? parseInt(periodMonth.split('-')[1]) : now.getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().slice(0, 10);

    // Role-based scoping
    const filters = { startDate, endDate, familyId: user.familyId };
    if (['LIMITED', 'VIEWER'].includes(user.role)) {
      filters.userId = user.id;
    }

    const db = getDatabase();

    // Income & expenses
    let query = `
      SELECT
        COALESCE(SUM(CASE WHEN type='INCOME' THEN amount ELSE 0 END), 0) as totalIncome,
        COALESCE(SUM(CASE WHEN type='EXPENSE' THEN amount ELSE 0 END), 0) as totalExpenses
      FROM transactions
      WHERE familyId = ? AND date >= ? AND date <= ? AND isDeleted = 0
    `;
    const params = [filters.familyId, startDate, endDate];
    if (filters.userId) { query += ' AND userId = ?'; params.push(filters.userId); }

    const row = db.prepare(query).get(...params);
    const totalIncome = roundCurrency(row.totalIncome);
    const totalExpenses = roundCurrency(row.totalExpenses);
    const netBalance = roundCurrency(totalIncome - totalExpenses);
    const savingsRate = totalIncome > 0 ? roundCurrency((netBalance / totalIncome) * 100) : 0;

    // Previous month comparison
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const prevStart = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
    const prevEnd = new Date(prevYear, prevMonth, 0).toISOString().slice(0, 10);

    let prevQuery = `
      SELECT COALESCE(SUM(CASE WHEN type='EXPENSE' THEN amount ELSE 0 END), 0) as prevExpenses
      FROM transactions
      WHERE familyId = ? AND date >= ? AND date <= ? AND isDeleted = 0
    `;
    const prevParams = [filters.familyId, prevStart, prevEnd];
    if (filters.userId) { prevQuery += ' AND userId = ?'; prevParams.push(filters.userId); }
    const prevRow = db.prepare(prevQuery).get(...prevParams);
    const percentageChange = prevRow.prevExpenses > 0
      ? roundCurrency(((totalExpenses - prevRow.prevExpenses) / prevRow.prevExpenses) * 100)
      : 0;

    // Budget status
    const budgetStatus = user.role === 'GUEST' ? null : budgetService.getStatusSummary(user.familyId);

    // Unread alerts count
    const alertCount = Alert.countUnread(user.id);

    // Recent transactions
    const recentTxn = Transaction.list({
      familyId: filters.familyId,
      userId: filters.userId,
      limit: 5,
      sortBy: 'date',
      sortOrder: 'DESC',
    });

    const monthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    return {
      period: `${monthNames[month]} ${year}`,
      summary: { totalIncome, totalExpenses, netBalance, savingsRate, percentageChange },
      budgetStatus,
      alertCount,
      recentTransactions: recentTxn.data,
    };
  },

  /**
   * Category breakdown for a period.
   */
  getCategoryBreakdown(user, periodMonth) {
    const now = new Date();
    const year = periodMonth ? parseInt(periodMonth.split('-')[0]) : now.getFullYear();
    const month = periodMonth ? parseInt(periodMonth.split('-')[1]) : now.getMonth() + 1;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().slice(0, 10);

    const db = getDatabase();
    let query = `
      SELECT category, SUM(amount) as amount, COUNT(*) as transactionCount
      FROM transactions
      WHERE familyId = ? AND type = 'EXPENSE' AND date >= ? AND date <= ? AND isDeleted = 0
    `;
    const params = [user.familyId, startDate, endDate];
    if (['LIMITED', 'VIEWER'].includes(user.role)) {
      query += ' AND userId = ?';
      params.push(user.id);
    }
    query += ' GROUP BY category ORDER BY amount DESC';

    const rows = db.prepare(query).all(...params);
    const totalExpenses = rows.reduce((s, r) => s + r.amount, 0);

    // Enrich with budget data
    const budgets = budgetService.list(user.familyId, { isActive: true });
    const budgetMap = {};
    budgets.forEach(b => { budgetMap[b.category] = b; });

    return rows.map(r => ({
      category: r.category,
      amount: roundCurrency(r.amount),
      percentage: totalExpenses > 0 ? roundCurrency((r.amount / totalExpenses) * 100) : 0,
      transactionCount: r.transactionCount,
      budget: budgetMap[r.category]?.amountLimit || null,
      status: budgetMap[r.category]?.status || null,
    }));
  },

  /**
   * Monthly income/expense trends over the last N months.
   */
  getMonthlyTrends(user, months = 6) {
    const userId = ['LIMITED', 'VIEWER'].includes(user.role) ? user.id : null;
    const totals = Transaction.monthlyTotals(user.familyId, months, userId);

    const labels = totals.map(t => t.month);
    const income = totals.map(t => t.income);
    const expenses = totals.map(t => t.expenses);
    const netSavings = totals.map((t, i) => roundCurrency(income[i] - expenses[i]));

    return { months: labels, income, expenses, netSavings };
  },

  /**
   * Net worth tracking (OWNER and ADULT only).
   * Net worth = all-time income − all-time expenses.
   */
  getNetWorth(user) {
    const db = getDatabase();

    // All-time totals
    const row = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type='INCOME' THEN amount ELSE 0 END), 0) as totalIncome,
        COALESCE(SUM(CASE WHEN type='EXPENSE' THEN amount ELSE 0 END), 0) as totalExpenses
      FROM transactions WHERE familyId = ? AND isDeleted = 0
    `).get(user.familyId);

    const netWorth = roundCurrency(row.totalIncome - row.totalExpenses);

    // Monthly history
    const history = Transaction.monthlyTotals(user.familyId, 12);
    let runningNetWorth = 0;
    const netWorthHistory = history.map(m => {
      runningNetWorth += m.income - m.expenses;
      return { month: m.month, netWorth: roundCurrency(runningNetWorth) };
    });

    // Determine trend
    let trend = 'STABLE';
    if (netWorthHistory.length >= 2) {
      const last = netWorthHistory[netWorthHistory.length - 1]?.netWorth || 0;
      const prev = netWorthHistory[netWorthHistory.length - 2]?.netWorth || 0;
      if (last > prev) trend = 'INCREASING';
      else if (last < prev) trend = 'DECREASING';
    }

    const latestMonthIncome = history[history.length - 1]?.income || 0;
    const latestMonthExpenses = history[history.length - 1]?.expenses || 0;
    const monthlyChange = roundCurrency(latestMonthIncome - latestMonthExpenses);

    return {
      current: {
        assets: roundCurrency(row.totalIncome),
        liabilities: roundCurrency(row.totalExpenses),
        netWorth,
      },
      history: netWorthHistory,
      trend,
      monthlyChange,
    };
  },
};

module.exports = analyticsService;
