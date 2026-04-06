/**
 * RecurringTransaction model — tracks recurring payments/income.
 */

const { getDatabase } = require('../config/database');
const { generateId, roundCurrency } = require('../utils/helpers');

const RecurringTransaction = {
  create(data) {
    const db = getDatabase();
    const id = generateId();
    db.prepare(`
      INSERT INTO recurring_transactions
        (id, userId, familyId, amount, type, category, description, merchantName, frequency, nextDueDate)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, data.userId, data.familyId,
      roundCurrency(data.amount), data.type, data.category,
      data.description || null, data.merchantName || null,
      data.frequency, data.nextDueDate,
    );
    return RecurringTransaction.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM recurring_transactions WHERE id = ?').get(id);
    return row ? { ...row, isActive: !!row.isActive } : null;
  },

  /** Find recurring transactions due within the next N days. */
  findDueSoon(familyId, daysAhead = 2) {
    const db = getDatabase();
    const today = new Date().toISOString().slice(0, 10);
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);
    const futureDateStr = futureDate.toISOString().slice(0, 10);

    return db.prepare(`
      SELECT * FROM recurring_transactions
      WHERE familyId = ? AND isActive = 1 AND nextDueDate >= ? AND nextDueDate <= ?
    `).all(familyId, today, futureDateStr).map(r => ({ ...r, isActive: !!r.isActive }));
  },

  listByFamily(familyId, { userId, isActive } = {}) {
    const db = getDatabase();
    const conds = ['familyId = ?'];
    const params = [familyId];
    if (userId) { conds.push('userId = ?'); params.push(userId); }
    if (isActive !== undefined) { conds.push('isActive = ?'); params.push(isActive ? 1 : 0); }
    return db.prepare(
      `SELECT * FROM recurring_transactions WHERE ${conds.join(' AND ')} ORDER BY nextDueDate`
    ).all(...params).map(r => ({ ...r, isActive: !!r.isActive }));
  },

  update(id, fields) {
    const db = getDatabase();
    const allowed = ['amount', 'type', 'category', 'description', 'merchantName', 'frequency', 'nextDueDate', 'isActive'];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        let val = fields[key];
        if (key === 'amount') val = roundCurrency(val);
        if (key === 'isActive') val = val ? 1 : 0;
        sets.push(`${key} = ?`);
        values.push(val);
      }
    }
    if (sets.length === 0) return RecurringTransaction.findById(id);
    sets.push("updatedAt = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE recurring_transactions SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return RecurringTransaction.findById(id);
  },

  deactivate(id) {
    return RecurringTransaction.update(id, { isActive: false });
  },
};

module.exports = RecurringTransaction;
