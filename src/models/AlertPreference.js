/**
 * AlertPreference model — per-user alert preferences.
 */

const { getDatabase } = require('../config/database');
const { generateId } = require('../utils/helpers');

const AlertPreference = {
  /** Get preferences for a user (create defaults if absent). */
  getOrCreate(userId) {
    const db = getDatabase();
    let row = db.prepare('SELECT * FROM alert_preferences WHERE userId = ?').get(userId);
    if (!row) {
      const id = generateId();
      db.prepare('INSERT INTO alert_preferences (id, userId) VALUES (?, ?)').run(id, userId);
      row = db.prepare('SELECT * FROM alert_preferences WHERE userId = ?').get(userId);
    }
    return AlertPreference._parse(row);
  },

  /** Update preferences for a user. */
  update(userId, fields) {
    const db = getDatabase();
    // Ensure row exists
    AlertPreference.getOrCreate(userId);

    const allowed = [
      'budgetThreshold', 'budgetExceeded', 'anomalyDetection', 'monthlySummary',
      'recurringPayment', 'lowBalance', 'paymentDue',
      'channels', 'quietHoursStart', 'quietHoursEnd', 'frequency',
    ];
    const sets = [];
    const values = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        let val = fields[key];
        if (key === 'channels' && Array.isArray(val)) val = JSON.stringify(val);
        if (typeof val === 'boolean') val = val ? 1 : 0;
        sets.push(`${key} = ?`);
        values.push(val);
      }
    }
    if (sets.length === 0) return AlertPreference.getOrCreate(userId);
    sets.push("updatedAt = datetime('now')");
    values.push(userId);
    db.prepare(`UPDATE alert_preferences SET ${sets.join(', ')} WHERE userId = ?`).run(...values);
    return AlertPreference.getOrCreate(userId);
  },

  _parse(row) {
    if (!row) return null;
    return {
      ...row,
      channels: row.channels ? JSON.parse(row.channels) : ['IN_APP'],
      budgetThreshold: !!row.budgetThreshold,
      budgetExceeded: !!row.budgetExceeded,
      anomalyDetection: !!row.anomalyDetection,
      monthlySummary: !!row.monthlySummary,
      recurringPayment: !!row.recurringPayment,
      lowBalance: !!row.lowBalance,
      paymentDue: !!row.paymentDue,
    };
  },
};

module.exports = AlertPreference;
