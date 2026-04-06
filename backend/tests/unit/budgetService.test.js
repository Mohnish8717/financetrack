/**
 * Unit tests for budget service — spending calculations and status.
 */

const { getDatabase, closeDatabase } = require('../../src/config/database');
const budgetService = require('../../src/services/budgetService');
const Transaction = require('../../src/models/Transaction');
const Family = require('../../src/models/Family');
const User = require('../../src/models/User');
const bcrypt = require('bcryptjs');

process.env.DB_PATH = ':memory:';

let testFamily, testUser;

beforeAll(() => { getDatabase(); });

beforeEach(() => {
  const db = getDatabase();
  // Disable FK checks during cleanup to avoid ordering issues
  db.pragma('foreign_keys = OFF');
  db.exec('DELETE FROM settlements');
  db.exec('DELETE FROM shared_expenses');
  db.exec('DELETE FROM alert_preferences');
  db.exec('DELETE FROM alerts');
  db.exec('DELETE FROM recurring_transactions');
  db.exec('DELETE FROM invitations');
  db.exec('DELETE FROM budgets');
  db.exec('DELETE FROM transactions');
  db.exec('DELETE FROM users');
  db.exec('DELETE FROM families');
  db.pragma('foreign_keys = ON');

  testFamily = Family.create({ name: 'Test', type: 'FAMILY' });
  const hash = bcrypt.hashSync('password123', 10);
  testUser = User.create({
    email: 'owner@test.com', passwordHash: hash,
    firstName: 'Test', lastName: 'Owner',
    role: 'OWNER', familyId: testFamily.id,
  });
});

afterAll(() => { closeDatabase(); });

describe('Budget Status Calculation', () => {
  it('should be ON_TRACK when under threshold', () => {
    const budget = budgetService.create(testFamily.id, {
      category: 'GROCERIES', amountLimit: 600, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 200, type: 'EXPENSE', category: 'GROCERIES', date: '2026-04-15',
    });

    const enriched = budgetService.getById(budget.id, testFamily.id);
    expect(enriched.status).toBe('ON_TRACK');
    expect(enriched.currentSpending).toBe(200);
    expect(enriched.percentageUsed).toBeCloseTo(33.33, 1);
    expect(enriched.remaining).toBeCloseTo(400, 0);
  });

  it('should be AT_LIMIT when at threshold', () => {
    const budget = budgetService.create(testFamily.id, {
      category: 'GROCERIES', amountLimit: 500, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 400, type: 'EXPENSE', category: 'GROCERIES', date: '2026-04-15',
    });

    const enriched = budgetService.getById(budget.id, testFamily.id);
    expect(enriched.status).toBe('AT_LIMIT');
    expect(enriched.percentageUsed).toBe(80);
  });

  it('should be EXCEEDED when over limit', () => {
    const budget = budgetService.create(testFamily.id, {
      category: 'DINING', amountLimit: 300, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 350, type: 'EXPENSE', category: 'DINING', date: '2026-04-15',
    });

    const enriched = budgetService.getById(budget.id, testFamily.id);
    expect(enriched.status).toBe('EXCEEDED');
    expect(enriched.remaining).toBeLessThan(0);
  });

  it('should only count EXPENSE transactions, not INCOME', () => {
    const budget = budgetService.create(testFamily.id, {
      category: 'FREELANCE', amountLimit: 1000, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 5000, type: 'INCOME', category: 'FREELANCE', date: '2026-04-01',
    });

    const enriched = budgetService.getById(budget.id, testFamily.id);
    expect(enriched.currentSpending).toBe(0);
    expect(enriched.status).toBe('ON_TRACK');
  });
});

describe('Budget Status Summary', () => {
  it('should count budgets by status', () => {
    // ON_TRACK budget
    budgetService.create(testFamily.id, {
      category: 'GROCERIES', amountLimit: 1000, period: 'MONTHLY',
      startDate: '2026-04-01', endDate: '2026-04-30',
    });

    // EXCEEDED budget
    budgetService.create(testFamily.id, {
      category: 'DINING', amountLimit: 100, period: 'MONTHLY',
      startDate: '2026-04-01', endDate: '2026-04-30',
    });
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 150, type: 'EXPENSE', category: 'DINING', date: '2026-04-15',
    });

    const summary = budgetService.getStatusSummary(testFamily.id);
    expect(summary.onTrack).toBe(1);
    expect(summary.exceeded).toBe(1);
  });
});
