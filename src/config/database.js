/**
 * Database configuration and schema initialisation.
 * Uses better-sqlite3 for synchronous, embedded SQLite.
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const env = require('./environment');

// Ensure the data directory exists
const dbDir = path.dirname(env.DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let db;

/**
 * Get (or create) the singleton database connection.
 * @returns {import('better-sqlite3').Database}
 */
function getDatabase() {
  if (db) return db;

  db = new Database(env.DB_PATH);

  // Performance pragmas
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  initialiseSchema(db);
  return db;
}

/**
 * Create all tables and indexes if they do not already exist.
 */
function initialiseSchema(database) {
  database.exec(`
    -- ===================== FAMILIES =====================
    CREATE TABLE IF NOT EXISTS families (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      ownerId       TEXT,
      type          TEXT NOT NULL DEFAULT 'INDIVIDUAL' CHECK(type IN ('INDIVIDUAL','FAMILY','ROOMMATES')),
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ===================== USERS =====================
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      email         TEXT NOT NULL UNIQUE,
      passwordHash  TEXT NOT NULL,
      firstName     TEXT NOT NULL,
      lastName      TEXT NOT NULL,
      role          TEXT NOT NULL DEFAULT 'ADULT' CHECK(role IN ('OWNER','ADULT','LIMITED','VIEWER','GUEST')),
      familyId      TEXT,
      status        TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE','SUSPENDED')),
      lowBalanceThreshold REAL DEFAULT 500,
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (familyId) REFERENCES families(id)
    );

    -- Back-reference from families to owner
    -- (deferred because users table may not exist when families is created)

    -- ===================== TRANSACTIONS =====================
    CREATE TABLE IF NOT EXISTS transactions (
      id            TEXT PRIMARY KEY,
      userId        TEXT NOT NULL,
      familyId      TEXT NOT NULL,
      amount        REAL NOT NULL CHECK(amount > 0),
      type          TEXT NOT NULL CHECK(type IN ('INCOME','EXPENSE')),
      category      TEXT NOT NULL,
      date          TEXT NOT NULL,
      time          TEXT,
      description   TEXT,
      merchantName  TEXT,
      tags          TEXT,
      isShared      INTEGER NOT NULL DEFAULT 0,
      receiptUrl    TEXT,
      isDeleted     INTEGER NOT NULL DEFAULT 0,
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId)   REFERENCES users(id),
      FOREIGN KEY (familyId) REFERENCES families(id)
    );
    CREATE INDEX IF NOT EXISTS idx_txn_family_date     ON transactions(familyId, date);
    CREATE INDEX IF NOT EXISTS idx_txn_user            ON transactions(userId);
    CREATE INDEX IF NOT EXISTS idx_txn_category        ON transactions(category);

    -- ===================== BUDGETS =====================
    CREATE TABLE IF NOT EXISTS budgets (
      id                      TEXT PRIMARY KEY,
      familyId                TEXT NOT NULL,
      category                TEXT NOT NULL,
      amountLimit             REAL NOT NULL CHECK(amountLimit > 0),
      alertThresholdPercentage INTEGER NOT NULL DEFAULT 80 CHECK(alertThresholdPercentage BETWEEN 0 AND 100),
      period                  TEXT NOT NULL CHECK(period IN ('WEEKLY','MONTHLY','YEARLY')),
      startDate               TEXT NOT NULL,
      endDate                 TEXT NOT NULL,
      isActive                INTEGER NOT NULL DEFAULT 1,
      description             TEXT,
      createdAt               TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt               TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (familyId) REFERENCES families(id),
      UNIQUE(familyId, category, period, startDate)
    );
    CREATE INDEX IF NOT EXISTS idx_budget_family ON budgets(familyId);

    -- ===================== ALERTS =====================
    CREATE TABLE IF NOT EXISTS alerts (
      id            TEXT PRIMARY KEY,
      userId        TEXT NOT NULL,
      familyId      TEXT NOT NULL,
      type          TEXT NOT NULL CHECK(type IN (
        'BUDGET_THRESHOLD','BUDGET_EXCEEDED','ANOMALY_DETECTION',
        'MONTHLY_SUMMARY','RECURRING_PAYMENT','LOW_BALANCE','PAYMENT_DUE'
      )),
      title         TEXT NOT NULL,
      message       TEXT NOT NULL,
      data          TEXT,
      severity      TEXT NOT NULL DEFAULT 'MEDIUM' CHECK(severity IN ('LOW','MEDIUM','HIGH')),
      status        TEXT NOT NULL DEFAULT 'UNREAD' CHECK(status IN ('UNREAD','READ','DISMISSED','ARCHIVED')),
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId)   REFERENCES users(id),
      FOREIGN KEY (familyId) REFERENCES families(id)
    );
    CREATE INDEX IF NOT EXISTS idx_alert_user_status ON alerts(userId, status);
    CREATE INDEX IF NOT EXISTS idx_alert_family      ON alerts(familyId);

    -- ===================== ALERT PREFERENCES =====================
    CREATE TABLE IF NOT EXISTS alert_preferences (
      id            TEXT PRIMARY KEY,
      userId        TEXT NOT NULL UNIQUE,
      budgetThreshold   INTEGER NOT NULL DEFAULT 1,
      budgetExceeded    INTEGER NOT NULL DEFAULT 1,
      anomalyDetection  INTEGER NOT NULL DEFAULT 1,
      monthlySummary    INTEGER NOT NULL DEFAULT 1,
      recurringPayment  INTEGER NOT NULL DEFAULT 1,
      lowBalance        INTEGER NOT NULL DEFAULT 1,
      paymentDue        INTEGER NOT NULL DEFAULT 1,
      channels          TEXT NOT NULL DEFAULT '["IN_APP"]',
      quietHoursStart   TEXT DEFAULT '22:00',
      quietHoursEnd     TEXT DEFAULT '08:00',
      frequency         TEXT NOT NULL DEFAULT 'REAL_TIME' CHECK(frequency IN ('REAL_TIME','DAILY_DIGEST','WEEKLY')),
      createdAt         TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt         TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId) REFERENCES users(id)
    );

    -- ===================== RECURRING TRANSACTIONS =====================
    CREATE TABLE IF NOT EXISTS recurring_transactions (
      id            TEXT PRIMARY KEY,
      userId        TEXT NOT NULL,
      familyId      TEXT NOT NULL,
      amount        REAL NOT NULL CHECK(amount > 0),
      type          TEXT NOT NULL CHECK(type IN ('INCOME','EXPENSE')),
      category      TEXT NOT NULL,
      description   TEXT,
      merchantName  TEXT,
      frequency     TEXT NOT NULL CHECK(frequency IN ('WEEKLY','MONTHLY','YEARLY')),
      nextDueDate   TEXT NOT NULL,
      isActive      INTEGER NOT NULL DEFAULT 1,
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (userId)   REFERENCES users(id),
      FOREIGN KEY (familyId) REFERENCES families(id)
    );

    -- ===================== SHARED EXPENSES =====================
    CREATE TABLE IF NOT EXISTS shared_expenses (
      id              TEXT PRIMARY KEY,
      familyId        TEXT NOT NULL,
      transactionId   TEXT,
      totalAmount     REAL NOT NULL CHECK(totalAmount > 0),
      paidByUserId    TEXT NOT NULL,
      description     TEXT,
      splitType       TEXT NOT NULL DEFAULT 'EQUAL' CHECK(splitType IN ('EQUAL','PROPORTIONAL','CUSTOM')),
      splits          TEXT NOT NULL DEFAULT '[]',
      isSettled       INTEGER NOT NULL DEFAULT 0,
      createdAt       TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt       TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (familyId)      REFERENCES families(id),
      FOREIGN KEY (paidByUserId)  REFERENCES users(id)
    );

    -- ===================== SETTLEMENTS =====================
    CREATE TABLE IF NOT EXISTS settlements (
      id            TEXT PRIMARY KEY,
      familyId      TEXT NOT NULL,
      sharedExpenseId TEXT NOT NULL,
      payerId       TEXT NOT NULL,
      payeeId       TEXT NOT NULL,
      amount        REAL NOT NULL CHECK(amount > 0),
      status        TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PAID')),
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt     TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (familyId)        REFERENCES families(id),
      FOREIGN KEY (sharedExpenseId)  REFERENCES shared_expenses(id),
      FOREIGN KEY (payerId)         REFERENCES users(id),
      FOREIGN KEY (payeeId)         REFERENCES users(id)
    );

    -- ===================== USER INVITATIONS =====================
    CREATE TABLE IF NOT EXISTS invitations (
      id            TEXT PRIMARY KEY,
      familyId      TEXT NOT NULL,
      email         TEXT NOT NULL,
      role          TEXT NOT NULL DEFAULT 'ADULT' CHECK(role IN ('OWNER','ADULT','LIMITED','VIEWER','GUEST')),
      token         TEXT NOT NULL UNIQUE,
      status        TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','EXPIRED','REJECTED')),
      invitedBy     TEXT NOT NULL,
      createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
      expiresAt     TEXT NOT NULL,
      FOREIGN KEY (familyId)  REFERENCES families(id),
      FOREIGN KEY (invitedBy) REFERENCES users(id)
    );
  `);
}

/**
 * Close the database connection (used in tests).
 */
function closeDatabase() {
  if (db) {
    db.close();
    db = undefined;
  }
}

module.exports = { getDatabase, closeDatabase };
