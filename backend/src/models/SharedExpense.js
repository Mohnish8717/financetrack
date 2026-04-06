/**
 * SharedExpense model — tracks shared/split expenses within a family.
 */

const { getDatabase } = require('../config/database');
const { generateId, roundCurrency } = require('../utils/helpers');

const SharedExpense = {
  create(data) {
    const db = getDatabase();
    const id = generateId();
    const splits = JSON.stringify(data.splits || []);
    db.prepare(`
      INSERT INTO shared_expenses (id, familyId, transactionId, totalAmount, paidByUserId, description, splitType, splits)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      data.familyId,
      data.transactionId || null,
      roundCurrency(data.totalAmount),
      data.paidByUserId,
      data.description || null,
      data.splitType || 'EQUAL',
      splits
    );
    return SharedExpense.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    const row = db.prepare(`
      SELECT se.*, u.firstName || ' ' || u.lastName AS payerName
      FROM shared_expenses se
      LEFT JOIN users u ON u.id = se.paidByUserId
      WHERE se.id = ?
    `).get(id);
    return row ? SharedExpense._parse(row) : null;
  },

  listByFamily(familyId, { isSettled } = {}) {
    const db = getDatabase();
    let query = `
      SELECT se.*, u.firstName || ' ' || u.lastName AS payerName
      FROM shared_expenses se
      LEFT JOIN users u ON u.id = se.paidByUserId
      WHERE se.familyId = ?
    `;
    const params = [familyId];
    if (isSettled !== undefined) { query += ' AND se.isSettled = ?'; params.push(isSettled ? 1 : 0); }
    query += ' ORDER BY se.createdAt DESC';
    return db.prepare(query).all(...params).map(SharedExpense._parse);
  },

  markSettled(id) {
    const db = getDatabase();
    db.prepare("UPDATE shared_expenses SET isSettled = 1, updatedAt = datetime('now') WHERE id = ?").run(id);
    return SharedExpense.findById(id);
  },

  _parse(row) {
    if (!row) return null;
    return { ...row, splits: row.splits ? JSON.parse(row.splits) : [], isSettled: !!row.isSettled };
  },
};

module.exports = SharedExpense;
