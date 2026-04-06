/**
 * Unit tests for validators — ensure valid and invalid inputs are handled correctly.
 */

const { validateCreateTransaction, validateUpdateTransaction, validateListTransactions } = require('../../src/validators/transactionValidator');
const { validateCreateBudget } = require('../../src/validators/budgetValidator');
const { validateSignup, validateLogin } = require('../../src/validators/userValidator');

describe('Transaction Validators', () => {
  describe('Create Transaction', () => {
    it('should pass with valid data', () => {
      const { error, value } = validateCreateTransaction({
        amount: 42.50,
        type: 'EXPENSE',
        category: 'GROCERIES',
        date: '2026-04-15',
        description: 'Weekly groceries',
      });
      expect(error).toBeNull();
      expect(value.amount).toBe(42.5);
    });

    it('should reject negative amount', () => {
      const { error } = validateCreateTransaction({
        amount: -10, type: 'EXPENSE', category: 'FOOD', date: '2026-04-15',
      });
      expect(error).not.toBeNull();
      expect(error[0].field).toBe('amount');
    });

    it('should reject missing required fields', () => {
      const { error } = validateCreateTransaction({});
      expect(error).not.toBeNull();
      expect(error.length).toBeGreaterThanOrEqual(3); // amount, type, category, date
    });

    it('should reject invalid type', () => {
      const { error } = validateCreateTransaction({
        amount: 100, type: 'TRANSFER', category: 'OTHER', date: '2026-04-15',
      });
      expect(error).not.toBeNull();
      expect(error[0].field).toBe('type');
    });

    it('should reject invalid date format', () => {
      const { error } = validateCreateTransaction({
        amount: 100, type: 'EXPENSE', category: 'OTHER', date: '04/15/2026',
      });
      expect(error).not.toBeNull();
      expect(error[0].field).toBe('date');
    });

    it('should accept and parse tags as array', () => {
      const { error, value } = validateCreateTransaction({
        amount: 50, type: 'EXPENSE', category: 'OTHER', date: '2026-04-15',
        tags: ['food', 'weekly'],
      });
      expect(error).toBeNull();
      expect(value.tags).toEqual(['food', 'weekly']);
    });
  });

  describe('Update Transaction', () => {
    it('should require at least one field', () => {
      const { error } = validateUpdateTransaction({});
      expect(error).not.toBeNull();
    });

    it('should accept partial updates', () => {
      const { error, value } = validateUpdateTransaction({ amount: 99.99 });
      expect(error).toBeNull();
      expect(value.amount).toBe(99.99);
    });
  });

  describe('List Transactions', () => {
    it('should set defaults for pagination', () => {
      const { error, value } = validateListTransactions({});
      expect(error).toBeNull();
      expect(value.page).toBe(1);
      expect(value.limit).toBe(20);
      expect(value.sortBy).toBe('date');
      expect(value.sortOrder).toBe('DESC');
    });
  });
});

describe('Budget Validators', () => {
  it('should pass with valid budget data', () => {
    const { error } = validateCreateBudget({
      category: 'GROCERIES', amountLimit: 600,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });
    expect(error).toBeNull();
  });

  it('should reject negative budget limit', () => {
    const { error } = validateCreateBudget({
      category: 'GROCERIES', amountLimit: -100,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });
    expect(error).not.toBeNull();
    expect(error[0].field).toBe('amountLimit');
  });

  it('should reject invalid period', () => {
    const { error } = validateCreateBudget({
      category: 'GROCERIES', amountLimit: 500,
      period: 'BIWEEKLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });
    expect(error).not.toBeNull();
  });

  it('should default alertThresholdPercentage to 80', () => {
    const { error, value } = validateCreateBudget({
      category: 'GROCERIES', amountLimit: 500,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });
    expect(error).toBeNull();
    expect(value.alertThresholdPercentage).toBe(80);
  });
});

describe('User Validators', () => {
  it('should pass valid signup data', () => {
    const { error } = validateSignup({
      email: 'test@example.com', password: 'securepass',
      firstName: 'John', lastName: 'Doe',
    });
    expect(error).toBeNull();
  });

  it('should reject invalid email', () => {
    const { error } = validateSignup({
      email: 'not-an-email', password: 'securepass',
      firstName: 'John', lastName: 'Doe',
    });
    expect(error).not.toBeNull();
    expect(error[0].field).toBe('email');
  });

  it('should reject short password', () => {
    const { error } = validateSignup({
      email: 'test@example.com', password: 'abc',
      firstName: 'John', lastName: 'Doe',
    });
    expect(error).not.toBeNull();
    expect(error[0].field).toBe('password');
  });

  it('should pass valid login data', () => {
    const { error } = validateLogin({
      email: 'test@example.com', password: 'securepass',
    });
    expect(error).toBeNull();
  });
});
