/**
 * Budget model — database access layer for the budgets table.
 */

const { getDatabase } = require('../config/database');
const { generateId, roundCurrency } = require('../utils/helpers');

const Budget = {
  create(data) {
    const db = getDatabase();
    const id = generateId();
    db.prepare(`
      INSERT INTO budgets (id, familyId, category, amountLimit, alertThresholdPercentage,
                           period, startDate, endDate, isActive, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, data.familyId, data.category,
      roundCurrency(data.amountLimit), data.alertThresholdPercentage || 80,
      data.period, data.startDate, data.endDate,
      data.isActive !== undefined ? (data.isActive ? 1 : 0) : 1,
      data.description || null,
    );
    return Budget.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM budgets WHERE id = ?').get(id);
    return row ? Budget._parse(row) : null;
  },

  /**
   * List budgets for a family, optionally filtering by category and active status.
   */
  list(familyId, { category, isActive, period } = {}) {
    const db = getDatabase();
    const conditions = ['familyId = ?'];
    const params = [familyId];
    if (category) { conditions.push('category = ?'); params.push(category); }
    if (isActive !== undefined) { conditions.push('isActive = ?'); params.push(isActive ? 1 : 0); }
    if (period) { conditions.push('period = ?'); params.push(period); }

    const rows = db.prepare(
      `SELECT * FROM budgets WHERE ${conditions.join(' AND ')} ORDER BY category`
    ).all(...params);
    return rows.map(Budget._parse);
  },

  update(id, fields) {
    const db = getDatabase();
    const allowed = ['amountLimit', 'alertThresholdPercentage', 'period', 'startDate', 'endDate', 'isActive', 'description'];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        let val = fields[key];
        if (key === 'amountLimit') val = roundCurrency(val);
        if (key === 'isActive') val = val ? 1 : 0;
        sets.push(`${key} = ?`);
        values.push(val);
      }
    }
    if (sets.length === 0) return Budget.findById(id);
    sets.push("updatedAt = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE budgets SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return Budget.findById(id);
  },

  /** Soft-deactivate a budget. */
  deactivate(id) {
    return Budget.update(id, { isActive: false });
  },

  /** Permanently delete a budget record. */
  delete(id) {
    const db = getDatabase();
    db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
    return true;
  },

  _parse(row) {
    if (!row) return null;
    return { ...row, isActive: !!row.isActive };
  },
};

module.exports = Budget;
