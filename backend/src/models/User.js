/**
 * User model — database access layer for the users table.
 */

const { getDatabase } = require('../config/database');
const { generateId } = require('../utils/helpers');

const User = {
  /**
   * Create a new user.
   * @param {object} data - { email, passwordHash, firstName, lastName, role, familyId, status }
   * @returns {object} The created user (without passwordHash)
   */
  create(data) {
    const db = getDatabase();
    const id = generateId();
    const stmt = db.prepare(`
      INSERT INTO users (id, email, passwordHash, firstName, lastName, role, familyId, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.email, data.passwordHash, data.firstName, data.lastName,
             data.role || 'ADULT', data.familyId || null, data.status || 'ACTIVE');
    return User.findById(id);
  },

  /** Find user by primary key. */
  findById(id) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  /** Find user by email. */
  findByEmail(email) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  },

  /** Search users globally by name or email. */
  searchUsers(query) {
    const db = getDatabase();
    const searchPattern = `%${query}%`;
    return db.prepare(`
      SELECT id, email, firstName, lastName
      FROM users 
      WHERE email LIKE ? OR firstName LIKE ? OR lastName LIKE ?
      LIMIT 10
    `).all(searchPattern, searchPattern, searchPattern);
  },

  /** List all members of a family. */
  findByFamilyId(familyId) {
    const db = getDatabase();
    return db.prepare('SELECT id, email, firstName, lastName, role, status, createdAt FROM users WHERE familyId = ?').all(familyId);
  },

  /** Update user fields. */
  update(id, fields) {
    const db = getDatabase();
    const allowed = ['firstName', 'lastName', 'role', 'status', 'familyId', 'lowBalanceThreshold', 'passwordHash'];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        sets.push(`${key} = ?`);
        values.push(fields[key]);
      }
    }
    if (sets.length === 0) return User.findById(id);
    sets.push("updatedAt = datetime('now')");
    values.push(id);
    db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return User.findById(id);
  },

  /** Strip sensitive fields before sending to client. */
  sanitize(user) {
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  },
};

module.exports = User;
