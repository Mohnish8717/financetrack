/**
 * Shared helper utilities used across the application.
 */

const { v4: uuidv4 } = require('uuid');

/** Generate a new UUID v4. */
const generateId = () => uuidv4();

/** Round a number to 2 decimal places (safe for currency). */
const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Calculate the start and end dates for a budget period relative to a reference date.
 * @param {'WEEKLY'|'MONTHLY'|'YEARLY'} period
 * @param {string} refDate - ISO date string (YYYY-MM-DD)
 * @returns {{ start: string, end: string }}
 */
function getPeriodBounds(period, refDate) {
  const d = new Date(refDate);
  let start, end;

  switch (period) {
    case 'WEEKLY': {
      const day = d.getDay(); // 0 = Sun
      start = new Date(d);
      start.setDate(d.getDate() - day);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      break;
    }
    case 'MONTHLY': {
      start = new Date(d.getFullYear(), d.getMonth(), 1);
      end = new Date(d.getFullYear(), d.getMonth() + 1, 0); // last day
      break;
    }
    case 'YEARLY': {
      start = new Date(d.getFullYear(), 0, 1);
      end = new Date(d.getFullYear(), 11, 31);
      break;
    }
    default:
      throw new Error(`Unknown period: ${period}`);
  }

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

/** Predefined transaction categories. */
const CATEGORIES = [
  'GROCERIES', 'UTILITIES', 'RENT', 'MORTGAGE', 'TRANSPORTATION',
  'ENTERTAINMENT', 'DINING', 'HEALTHCARE', 'INSURANCE', 'EDUCATION',
  'CLOTHING', 'PERSONAL_CARE', 'TRAVEL', 'GIFTS', 'SUBSCRIPTIONS',
  'SALARY', 'FREELANCE', 'INVESTMENTS', 'BUSINESS', 'OTHER',
];

/** Allowed transaction types. */
const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'];

/** Allowed user roles, ordered by privilege. */
const ROLES = ['OWNER', 'ADULT', 'LIMITED', 'VIEWER', 'GUEST'];

/** Allowed user statuses. */
const USER_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

/** Budget periods. */
const BUDGET_PERIODS = ['WEEKLY', 'MONTHLY', 'YEARLY'];

/** Alert types. */
const ALERT_TYPES = [
  'BUDGET_THRESHOLD', 'BUDGET_EXCEEDED', 'ANOMALY_DETECTION',
  'MONTHLY_SUMMARY', 'RECURRING_PAYMENT', 'LOW_BALANCE', 'PAYMENT_DUE',
];

/** Alert severities. */
const ALERT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH'];

/** Alert statuses / lifecycle. */
const ALERT_STATUSES = ['UNREAD', 'READ', 'DISMISSED', 'ARCHIVED'];

module.exports = {
  generateId,
  roundCurrency,
  getPeriodBounds,
  CATEGORIES,
  TRANSACTION_TYPES,
  ROLES,
  USER_STATUSES,
  BUDGET_PERIODS,
  ALERT_TYPES,
  ALERT_SEVERITIES,
  ALERT_STATUSES,
};
