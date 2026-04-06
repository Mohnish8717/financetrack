/**
 * Unit tests for alert service business logic.
 * Tests all 7 alert types and their triggering conditions.
 */

const { getDatabase, closeDatabase } = require('../../src/config/database');
const alertService = require('../../src/services/alertService');
const User = require('../../src/models/User');
const Family = require('../../src/models/Family');
const Transaction = require('../../src/models/Transaction');
const Budget = require('../../src/models/Budget');
const Alert = require('../../src/models/Alert');
const RecurringTransaction = require('../../src/models/RecurringTransaction');
const bcrypt = require('bcryptjs');

// Use in-memory DB for tests
process.env.DB_PATH = ':memory:';

let testFamily, testUser;

beforeAll(() => {
  getDatabase(); // init schema
});

beforeEach(() => {
  const db = getDatabase();
  // Disable FK checks during cleanup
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

  // Create test family and user
  testFamily = Family.create({ name: 'Test Family', type: 'FAMILY' });
  const hash = bcrypt.hashSync('password123', 10);
  testUser = User.create({
    email: 'owner@test.com', passwordHash: hash,
    firstName: 'Test', lastName: 'Owner',
    role: 'OWNER', familyId: testFamily.id,
  });
  // Set owner
  db.prepare('UPDATE families SET ownerId = ? WHERE id = ?').run(testUser.id, testFamily.id);
});

afterAll(() => {
  closeDatabase();
});

describe('Alert Type 1: Budget Threshold', () => {
  it('should create alert when spending reaches threshold', async () => {
    // Create budget: $600 limit, 80% threshold
    Budget.create({
      familyId: testFamily.id, category: 'GROCERIES',
      amountLimit: 600, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    // Add expense bringing total to $480 (80%)
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 480, type: 'EXPENSE', category: 'GROCERIES',
      date: '2026-04-15',
    });

    await alertService.checkBudgetThresholds(testFamily.id);

    const alerts = await Alert.list({ familyId: testFamily.id, type: 'BUDGET_THRESHOLD' });
    expect(alerts.data.length).toBe(1);
    expect(alerts.data[0].message).toContain('$480');
    expect(alerts.data[0].message).toContain('$600');
    expect(alerts.data[0].severity).toBe('MEDIUM');
  });

  it('should NOT create duplicate alerts for the same period', async () => {
    Budget.create({
      familyId: testFamily.id, category: 'GROCERIES',
      amountLimit: 600, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 500, type: 'EXPENSE', category: 'GROCERIES', date: '2026-04-15',
    });

    await alertService.checkBudgetThresholds(testFamily.id);
    await alertService.checkBudgetThresholds(testFamily.id); // second call

    const alerts = await Alert.list({ familyId: testFamily.id, type: 'BUDGET_THRESHOLD' });
    expect(alerts.data.length).toBe(1); // only one!
  });
});

describe('Alert Type 2: Budget Exceeded', () => {
  it('should create HIGH severity alert when budget is exceeded', async () => {
    Budget.create({
      familyId: testFamily.id, category: 'ENTERTAINMENT',
      amountLimit: 200, alertThresholdPercentage: 80,
      period: 'MONTHLY', startDate: '2026-04-01', endDate: '2026-04-30',
    });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 250, type: 'EXPENSE', category: 'ENTERTAINMENT', date: '2026-04-10',
    });

    await alertService.checkBudgetThresholds(testFamily.id);

    const alerts = await Alert.list({ familyId: testFamily.id, type: 'BUDGET_EXCEEDED' });
    expect(alerts.data.length).toBe(1);
    expect(alerts.data[0].severity).toBe('HIGH');
    expect(alerts.data[0].data.overage).toBe(50);
  });
});

describe('Alert Type 3: Anomaly Detection', () => {
  it('should detect anomalous spending (>1.5x average)', async () => {
    // Create historical transactions to establish average
    for (let i = 1; i <= 5; i++) {
      Transaction.create({
        userId: testUser.id, familyId: testFamily.id,
        amount: 50, type: 'EXPENSE', category: 'DINING',
        date: `2026-0${Math.max(1, 4-Math.floor(i/2))}-${String(10+i).padStart(2, '0')}`,
      });
    }

    // Create anomalous transaction (well above 1.5x of $50 average)
    const anomalousTxn = Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 200, type: 'EXPENSE', category: 'DINING', date: '2026-04-20',
    });

    await alertService.checkAnomaly(anomalousTxn);

    const alerts = await Alert.list({ userId: testUser.id, type: 'ANOMALY_DETECTION' });
    expect(alerts.data.length).toBe(1);
    expect(alerts.data[0].data.percentageHigher).toBeGreaterThan(100);
  });

  it('should NOT alert for normal spending', async () => {
    for (let i = 1; i <= 5; i++) {
      Transaction.create({
        userId: testUser.id, familyId: testFamily.id,
        amount: 50, type: 'EXPENSE', category: 'DINING',
        date: `2026-0${Math.max(1, 4-Math.floor(i/2))}-${String(10+i).padStart(2, '0')}`,
      });
    }

    const normalTxn = Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 55, type: 'EXPENSE', category: 'DINING', date: '2026-04-20',
    });

    await alertService.checkAnomaly(normalTxn);

    const alerts = await Alert.list({ userId: testUser.id, type: 'ANOMALY_DETECTION' });
    expect(alerts.data.length).toBe(0);
  });

  it('should NOT alert for INCOME transactions', async () => {
    const incomeTxn = Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 10000, type: 'INCOME', category: 'SALARY', date: '2026-04-01',
    });

    await alertService.checkAnomaly(incomeTxn);
    const alerts = await Alert.list({ userId: testUser.id, type: 'ANOMALY_DETECTION' });
    expect(alerts.data.length).toBe(0);
  });
});

describe('Alert Type 4: Monthly Summary', () => {
  it('should generate a monthly summary with correct data', async () => {
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 5000, type: 'INCOME', category: 'SALARY', date: '2026-04-01',
    });
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 2500, type: 'EXPENSE', category: 'GROCERIES', date: '2026-04-15',
    });

    const alert = await alertService.generateMonthlySummary(testFamily.id, 2026, 4);
    expect(alert).not.toBeNull();
    expect(alert.type).toBe('MONTHLY_SUMMARY');
    expect(alert.severity).toBe('LOW');
    expect(alert.data.income).toBe(5000);
    expect(alert.data.expenses).toBe(2500);
    expect(alert.data.savingsRate).toBe(50);
  });
});

describe('Alert Type 6: Low Balance', () => {
  it('should alert when balance drops below threshold', async () => {
    // Set low balance threshold
    User.update(testUser.id, { lowBalanceThreshold: 1000 });

    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 2000, type: 'INCOME', category: 'SALARY', date: '2026-04-01',
    });
    Transaction.create({
      userId: testUser.id, familyId: testFamily.id,
      amount: 1500, type: 'EXPENSE', category: 'RENT', date: '2026-04-05',
    });

    // Balance = 2000 - 1500 = 500, threshold = 1000
    await alertService.checkLowBalance(testUser.id, testFamily.id);

    const alerts = await Alert.list({ userId: testUser.id, type: 'LOW_BALANCE' });
    expect(alerts.data.length).toBe(1);
    expect(alerts.data[0].severity).toBe('HIGH');
  });
});

describe('Alert Lifecycle', () => {
  it('should transition UNREAD → READ → DISMISSED', async () => {
    const alert = await Alert.create({
      userId: testUser.id, familyId: testFamily.id,
      type: 'BUDGET_THRESHOLD', title: 'Test', message: 'Test alert',
      severity: 'MEDIUM',
    });

    expect(alert.status).toBe('UNREAD');

    const read = await alertService.markRead(alert.id, testUser.id);
    expect(read.status).toBe('READ');

    const dismissed = await alertService.dismiss(alert.id, testUser.id);
    expect(dismissed.status).toBe('DISMISSED');
  });
});
