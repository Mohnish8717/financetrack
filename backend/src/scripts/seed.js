/**
 * Seed script — populates the database with sample data for development/demo.
 * Run: npm run seed
 */

const bcrypt = require('bcryptjs');
const { getDatabase, closeDatabase } = require('../config/database');
const User = require('../models/User');
const Family = require('../models/Family');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const RecurringTransaction = require('../models/RecurringTransaction');
const alertService = require('../services/alertService');
const logger = require('../utils/logger');

async function seed() {
  const db = getDatabase();
  logger.info('Clearing existing data...');
  
  // Disable foreign keys temporarily to clear all tables easily
  db.prepare('PRAGMA foreign_keys = OFF').run();
  
  const tables = [
    'invitations', 'settlements', 'shared_expenses', 'recurring_transactions',
    'alerts', 'alert_preferences', 'budgets', 'transactions', 'users', 'families'
  ];
  
  for (const table of tables) {
    db.prepare(`DELETE FROM ${table}`).run();
  }
  
  db.prepare('PRAGMA foreign_keys = ON').run();
  
  logger.info('Seeding database...');

  // 1. Create family
  const family = Family.create({ name: 'Smith Household', type: 'FAMILY' });
  logger.info(`Created family: ${family.id}`);

  // 2. Create users with different roles
  const passwordHash = await bcrypt.hash('password123', 10);
  const users = {};

  const userDefs = [
    { email: 'john@smith.com', firstName: 'John', lastName: 'Smith', role: 'OWNER' },
    { email: 'jane@smith.com', firstName: 'Jane', lastName: 'Smith', role: 'ADULT' },
    { email: 'kid@smith.com', firstName: 'Alex', lastName: 'Smith', role: 'LIMITED' },
    { email: 'viewer@smith.com', firstName: 'View', lastName: 'User', role: 'VIEWER' },
    { email: 'roommate@smith.com', firstName: 'Pat', lastName: 'Guest', role: 'GUEST' },
  ];

  for (const def of userDefs) {
    const user = User.create({ ...def, passwordHash, familyId: family.id });
    users[def.role] = user;
    logger.info(`Created ${def.role}: ${def.email}`);
  }

  // Set family owner
  db.prepare('UPDATE families SET ownerId = ? WHERE id = ?').run(users.OWNER.id, family.id);

  // 3. Create transactions (last 4 months)
  const categories = [
    { name: 'GROCERIES', amounts: [80, 65, 120, 45, 90] },
    { name: 'UTILITIES', amounts: [150, 145, 160] },
    { name: 'DINING', amounts: [35, 42, 28, 55, 20] },
    { name: 'ENTERTAINMENT', amounts: [15, 30, 25, 12] },
    { name: 'TRANSPORTATION', amounts: [50, 45, 60, 40] },
    { name: 'HEALTHCARE', amounts: [100, 250] },
    { name: 'SUBSCRIPTIONS', amounts: [15.99, 12.99, 9.99] },
  ];

  const months = ['2026-01', '2026-02', '2026-03', '2026-04'];
  let txnCount = 0;

  for (const month of months) {
    // Income
    Transaction.create({
      userId: users.OWNER.id, familyId: family.id,
      amount: 5000, type: 'INCOME', category: 'SALARY',
      date: `${month}-01`, description: 'Monthly salary',
    });
    Transaction.create({
      userId: users.ADULT.id, familyId: family.id,
      amount: 3500, type: 'INCOME', category: 'SALARY',
      date: `${month}-01`, description: 'Monthly salary',
    });

    // Expenses
    for (const cat of categories) {
      for (const amt of cat.amounts) {
        const day = String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
        Transaction.create({
          userId: [users.OWNER.id, users.ADULT.id][Math.floor(Math.random() * 2)],
          familyId: family.id,
          amount: amt + (Math.random() * 10 - 5), // slight variation
          type: 'EXPENSE', category: cat.name,
          date: `${month}-${day}`,
          description: `${cat.name.toLowerCase()} purchase`,
          merchantName: `${cat.name} Store`,
          isShared: Math.random() > 0.7,
        });
        txnCount++;
      }
    }
  }
  logger.info(`Created ${txnCount} expense transactions + 8 income transactions`);

  // 4. Create budgets
  const budgetDefs = [
    { category: 'GROCERIES', amountLimit: 600, period: 'MONTHLY' },
    { category: 'DINING', amountLimit: 200, period: 'MONTHLY' },
    { category: 'ENTERTAINMENT', amountLimit: 150, period: 'MONTHLY' },
    { category: 'UTILITIES', amountLimit: 500, period: 'MONTHLY' },
    { category: 'TRANSPORTATION', amountLimit: 300, period: 'MONTHLY' },
  ];

  for (const def of budgetDefs) {
    Budget.create({
      ...def, familyId: family.id,
      alertThresholdPercentage: 80,
      startDate: '2026-04-01', endDate: '2026-04-30',
    });
  }
  logger.info(`Created ${budgetDefs.length} budgets`);

  // 5. Create recurring transactions
  RecurringTransaction.create({
    userId: users.OWNER.id, familyId: family.id,
    amount: 15.99, type: 'EXPENSE', category: 'SUBSCRIPTIONS',
    description: 'Netflix', merchantName: 'Netflix',
    frequency: 'MONTHLY', nextDueDate: '2026-04-05',
  });
  RecurringTransaction.create({
    userId: users.OWNER.id, familyId: family.id,
    amount: 12.99, type: 'EXPENSE', category: 'SUBSCRIPTIONS',
    description: 'Spotify', merchantName: 'Spotify',
    frequency: 'MONTHLY', nextDueDate: '2026-04-10',
  });
  logger.info('Created 2 recurring transactions');

  // 6. Run alert checks
  await alertService.runAlertChecks(users.OWNER.id, family.id);
  await alertService.generateMonthlySummary(family.id, 2026, 3);
  logger.info('Ran alert checks and generated March summary');

  logger.info('');
  logger.info('═══════════════════════════════════════════════');
  logger.info('  Seed complete! Login credentials:');
  logger.info('  ─────────────────────────────────────────────');
  logger.info('  OWNER:   john@smith.com / password123');
  logger.info('  ADULT:   jane@smith.com / password123');
  logger.info('  LIMITED: kid@smith.com / password123');
  logger.info('  VIEWER:  viewer@smith.com / password123');
  logger.info('  GUEST:   roommate@smith.com / password123');
  logger.info('═══════════════════════════════════════════════');

  closeDatabase();
}

seed().catch(err => {
  logger.error('Seed failed', { error: err.message });
  process.exit(1);
});
