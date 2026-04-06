/**
 * Transaction model — database access layer for the transactions table.
 * Supports filtering, pagination, sorting, search, and soft delete.
 */

const { getDatabase } = require('../config/database');
const { generateId, roundCurrency } = require('../utils/helpers');

const Transaction = {
  /**
   * Create a new transaction.
   * @param {object} data
   * @returns {object} The created transaction
   */
  create(data) {
    const db = getDatabase();
    const id = generateId();
    const tags = Array.isArray(data.tags) ? JSON.stringify(data.tags) : (data.tags || null);
    db.prepare(`
      INSERT INTO transactions
        (id, userId, familyId, amount, type, category, date, time, description,
         merchantName, tags, isShared, receiptUrl)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, data.userId, data.familyId,
      roundCurrency(data.amount), data.type, data.category,
      data.date, data.time || null, data.description || null,
      data.merchantName || null, tags, data.isShared ? 1 : 0,
      data.receiptUrl || null,
    );
    return Transaction.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    const row = db.prepare(`
      SELECT t.*, u.firstName, u.lastName
      FROM transactions t
      LEFT JOIN users u ON t.userId = u.id
      WHERE t.id = ? AND t.isDeleted = 0
    `).get(id);
    return row ? Transaction._parse(row) : null;
  },

  /**
   * List transactions with filtering, pagination, and sorting.
   * @param {object} filters
   * @returns {{ data: object[], total: number, page: number, limit: number }}
   */
  list(filters = {}) {
    const db = getDatabase();
    const conditions = ['t.isDeleted = 0'];
    const params = [];

    // Ownership / family scoping
    if (filters.familyId) { conditions.push('t.familyId = ?'); params.push(filters.familyId); }
    if (filters.userId) { conditions.push('t.userId = ?'); params.push(filters.userId); }

    // Date range
    if (filters.startDate) { conditions.push('t.date >= ?'); params.push(filters.startDate); }
    if (filters.endDate) { conditions.push('t.date <= ?'); params.push(filters.endDate); }

    // Category (single or array)
    if (filters.category) {
      const cats = Array.isArray(filters.category) ? filters.category : [filters.category];
      conditions.push(`t.category IN (${cats.map(() => '?').join(',')})`);
      params.push(...cats);
    }

    // Type
    if (filters.type) { conditions.push('t.type = ?'); params.push(filters.type); }

    // Amount range
    if (filters.minAmount != null) { conditions.push('t.amount >= ?'); params.push(filters.minAmount); }
    if (filters.maxAmount != null) { conditions.push('t.amount <= ?'); params.push(filters.maxAmount); }

    // Merchant
    if (filters.merchantName) { conditions.push('t.merchantName LIKE ?'); params.push(`%${filters.merchantName}%`); }

    // isShared
    if (filters.isShared !== undefined) { conditions.push('t.isShared = ?'); params.push(filters.isShared ? 1 : 0); }

    // Tags (partial match on JSON text)
    if (filters.tag) { conditions.push('t.tags LIKE ?'); params.push(`%${filters.tag}%`); }

    // Search (description or merchantName)
    if (filters.search) {
      conditions.push('(t.description LIKE ? OR t.merchantName LIKE ?)');
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    // Sorting
    const sortableColumns = { date: 'date', amount: 'amount', category: 'category', createdAt: 'createdAt' };
    const sortBy = sortableColumns[filters.sortBy] || 'date';
    const sortOrder = filters.sortOrder === 'ASC' ? 'ASC' : 'DESC';

    // Count total
    const total = db.prepare(`SELECT COUNT(*) as count FROM transactions t ${whereClause}`).get(...params).count;

    // Pagination
    const page = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const rows = db.prepare(`
      SELECT t.*, u.firstName, u.lastName
      FROM transactions t
      LEFT JOIN users u ON t.userId = u.id
      ${whereClause}
      ORDER BY t.${sortBy} ${sortOrder}
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    return { data: rows.map(Transaction._parse), total, page, limit };
  },

  /**
   * Update a transaction.
   * @param {string} id
   * @param {object} fields
   * @returns {object|null}
   */
  update(id, fields) {
    const db = getDatabase();
    const allowed = [
      'amount', 'type', 'category', 'date', 'time', 'description',
      'merchantName', 'tags', 'isShared', 'receiptUrl',
    ];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        let val = fields[key];
        if (key === 'amount') val = roundCurrency(val);
        if (key === 'tags' && Array.isArray(val)) val = JSON.stringify(val);
        if (key === 'isShared') val = val ? 1 : 0;
        sets.push(`${key} = ?`);
        values.push(val);
      }
    }
    if (sets.length === 0) return Transaction.findById(id);
    sets.push("updatedAt = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE transactions SET ${sets.join(', ')} WHERE id = ? AND isDeleted = 0`).run(...values);
    return Transaction.findById(id);
  },

  /** Soft-delete a transaction. */
  softDelete(id) {
    const db = getDatabase();
    db.prepare("UPDATE transactions SET isDeleted = 1, updatedAt = datetime('now') WHERE id = ?").run(id);
  },

  /**
   * Sum expenses for a given family, category, and date range.
   * Used by budget tracking.
   */
  sumExpenses(familyId, category, startDate, endDate) {
    const db = getDatabase();
    const row = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM transactions
      WHERE familyId = ? AND category = ? AND type = 'EXPENSE'
        AND date >= ? AND date <= ? AND isDeleted = 0
    `).get(familyId, category, startDate, endDate);
    return roundCurrency(row.total);
  },

  /**
   * Calculate average spending in a category over the last N months for anomaly detection.
   * @returns {{ average: number, stddev: number, count: number }}
   */
  categoryAverageSpending(familyId, category, months = 3) {
    const db = getDatabase();
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    const rows = db.prepare(`
      SELECT amount FROM transactions
      WHERE familyId = ? AND category = ? AND type = 'EXPENSE'
        AND date >= ? AND isDeleted = 0
    `).all(familyId, category, cutoffStr);

    if (rows.length === 0) return { average: 0, stddev: 0, count: 0 };

    const amounts = rows.map(r => r.amount);
    const average = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const variance = amounts.reduce((s, a) => s + Math.pow(a - average, 2), 0) / amounts.length;
    const stddev = Math.sqrt(variance);

    return { average: roundCurrency(average), stddev: roundCurrency(stddev), count: amounts.length };
  },

  /**
   * Monthly totals for a family (used by trends / dashboard).
   * @param {string} familyId
   * @param {number} months - number of months in the past
   * @param {string|null} userId - if set, filter to user
   * @returns {Array<{ month: string, income: number, expenses: number }>}
   */
  monthlyTotals(familyId, months = 6, userId = null) {
    const db = getDatabase();
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months + 1);
    cutoff.setDate(1);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    let query = `
      SELECT
        strftime('%Y-%m', date) as month,
        type,
        COALESCE(SUM(amount), 0) as total
      FROM transactions
      WHERE familyId = ? AND date >= ? AND isDeleted = 0
    `;
    const params = [familyId, cutoffStr];
    if (userId) { query += ' AND userId = ?'; params.push(userId); }
    query += " GROUP BY month, type ORDER BY month";

    const rows = db.prepare(query).all(...params);

    // Pivot into month objects
    const map = {};
    rows.forEach(r => {
      if (!map[r.month]) map[r.month] = { month: r.month, income: 0, expenses: 0 };
      if (r.type === 'INCOME') map[r.month].income = roundCurrency(r.total);
      else map[r.month].expenses = roundCurrency(r.total);
    });

    return Object.values(map);
  },

  /** Parse a raw row: deserialise tags JSON. */
  _parse(row) {
    if (!row) return null;
    return { ...row, tags: row.tags ? JSON.parse(row.tags) : [], isShared: !!row.isShared, isDeleted: !!row.isDeleted };
  },
};

module.exports = Transaction;
