/**
 * Alert model — database access layer for the alerts table.
 */

const { getDatabase } = require('../config/database');
const { generateId } = require('../utils/helpers');
const { emitToUser } = require('../utils/socket');

const Alert = {
  async create(data) {
    const db = getDatabase();
    const id = generateId();
    const jsonData = data.data ? JSON.stringify(data.data) : null;
    db.prepare(`
      INSERT INTO alerts (id, userId, familyId, type, title, message, data, severity, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, data.userId, data.familyId, data.type,
      data.title, data.message, jsonData,
      data.severity || 'MEDIUM', data.status || 'UNREAD',
    );
    
    const alert = await Alert.findById(id);

    // Emit real-time notification
    if (alert) {
      emitToUser(alert.userId, 'new_alert', alert);
    }

    return alert;
  },

  async findById(id) {
    const db = getDatabase();
    const row = db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
    return row ? Alert._parse(row) : null;
  },

  /**
   * List alerts with filtering and pagination.
   */
  async list(filters = {}) {
    const db = getDatabase();
    const conditions = [];
    const params = [];

    if (filters.userId) { conditions.push('userId = ?'); params.push(filters.userId); }
    if (filters.familyId) { conditions.push('familyId = ?'); params.push(filters.familyId); }
    if (filters.type) { conditions.push('type = ?'); params.push(filters.type); }
    if (filters.status) { conditions.push('status = ?'); params.push(filters.status); }
    if (filters.severity) { conditions.push('severity = ?'); params.push(filters.severity); }

    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    const total = db.prepare(`SELECT COUNT(*) as count FROM alerts ${whereClause}`).get(...params).count;

    const page = Math.max(1, parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const rows = db.prepare(
      `SELECT * FROM alerts ${whereClause} ORDER BY createdAt DESC LIMIT ? OFFSET ?`
    ).all(...params, limit, offset);

    return { data: rows.map(Alert._parse), total, page, limit };
  },

  /** Mark an alert as READ. */
  async markRead(id) {
    const db = getDatabase();
    db.prepare("UPDATE alerts SET status = 'READ', updatedAt = datetime('now') WHERE id = ?").run(id);
    return Alert.findById(id);
  },

  /** Dismiss an alert. */
  async dismiss(id) {
    const db = getDatabase();
    db.prepare("UPDATE alerts SET status = 'DISMISSED', updatedAt = datetime('now') WHERE id = ?").run(id);
    return Alert.findById(id);
  },

  /** Archive an alert. */
  async archive(id) {
    const db = getDatabase();
    db.prepare("UPDATE alerts SET status = 'ARCHIVED', updatedAt = datetime('now') WHERE id = ?").run(id);
    return Alert.findById(id);
  },

  /** Count unread alerts for a user. */
  async countUnread(userId) {
    const db = getDatabase();
    return db.prepare("SELECT COUNT(*) as count FROM alerts WHERE userId = ? AND status = 'UNREAD'").get(userId).count;
  },

  /**
   * Check if a specific alert type already exists for a budget in the current period.
   * Prevents duplicate alerts per budget/period.
   */
  async existsForPeriod(familyId, type, periodKey) {
    const db = getDatabase();
    const row = db.prepare(
      "SELECT COUNT(*) as count FROM alerts WHERE familyId = ? AND type = ? AND data LIKE ?"
    ).get(familyId, type, `%${periodKey}%`);
    return row.count > 0;
  },

  _parse(row) {
    if (!row) return null;
    return { ...row, data: row.data ? JSON.parse(row.data) : null };
  },
};

module.exports = Alert;
