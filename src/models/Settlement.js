/**
 * Settlement model — tracks who owes whom for shared expenses.
 */

const { getDatabase } = require('../config/database');
const { generateId, roundCurrency } = require('../utils/helpers');

const Settlement = {
  create(data) {
    const db = getDatabase();
    const id = generateId();
    db.prepare(`
      INSERT INTO settlements (id, familyId, sharedExpenseId, payerId, payeeId, amount, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.familyId, data.sharedExpenseId, data.payerId, data.payeeId,
           roundCurrency(data.amount), data.status || 'PENDING');
    return Settlement.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM settlements WHERE id = ?').get(id);
  },

  listByFamily(familyId, { status, userId } = {}) {
    const db = getDatabase();
    const conds = ['familyId = ?'];
    const params = [familyId];
    if (status) { conds.push('status = ?'); params.push(status); }
    if (userId) { conds.push('(payerId = ? OR payeeId = ?)'); params.push(userId, userId); }
    return db.prepare(`SELECT * FROM settlements WHERE ${conds.join(' AND ')} ORDER BY createdAt DESC`).all(...params);
  },

  markPaid(id) {
    const db = getDatabase();
    db.prepare("UPDATE settlements SET status = 'PAID', updatedAt = datetime('now') WHERE id = ?").run(id);
    return Settlement.findById(id);
  },
};

module.exports = Settlement;
