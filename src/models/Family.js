/**
 * Family model — database access layer for the families table.
 */

const { getDatabase } = require('../config/database');
const { generateId } = require('../utils/helpers');

const Family = {
  /**
   * Create a new family/household.
   * @param {object} data - { name, ownerId, type }
   * @returns {object} The created family
   */
  create(data) {
    const db = getDatabase();
    const id = generateId();
    db.prepare(`
      INSERT INTO families (id, name, ownerId, type)
      VALUES (?, ?, ?, ?)
    `).run(id, data.name, data.ownerId, data.type || 'INDIVIDUAL');
    return Family.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM families WHERE id = ?').get(id);
  },

  update(id, fields) {
    const db = getDatabase();
    const allowed = ['name', 'type'];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        sets.push(`${key} = ?`);
        values.push(fields[key]);
      }
    }
    if (sets.length === 0) return Family.findById(id);
    sets.push("updatedAt = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE families SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return Family.findById(id);
  },
};

module.exports = Family;
