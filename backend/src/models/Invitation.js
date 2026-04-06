/**
 * Invitation model — tracks user invitations to join a family.
 */

const { getDatabase } = require('../config/database');
const { generateId } = require('../utils/helpers');
const crypto = require('crypto');

const Invitation = {
  create(data) {
    const db = getDatabase();
    const id = generateId();
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7-day expiry

    db.prepare(`
      INSERT INTO invitations (id, familyId, email, role, token, invitedBy, expiresAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.familyId, data.email, data.role || 'ADULT', token, data.invitedBy, expiresAt.toISOString());
    return Invitation.findById(id);
  },

  findById(id) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM invitations WHERE id = ?').get(id);
  },

  findByToken(token) {
    const db = getDatabase();
    return db.prepare(`
      SELECT i.*, u.firstName as inviterFirstName, u.lastName as inviterLastName 
      FROM invitations i
      JOIN users u ON i.invitedBy = u.id
      WHERE i.token = ? AND i.status = ?
    `).get(token, 'PENDING');
  },

  findByEmail(email) {
    const db = getDatabase();
    return db.prepare(`
      SELECT i.*, u.firstName as inviterFirstName, u.lastName as inviterLastName 
      FROM invitations i
      JOIN users u ON i.invitedBy = u.id
      WHERE i.email = ? AND i.status = ? 
      ORDER BY i.createdAt DESC
    `).all(email, 'PENDING');
  },

  findByEmailAndFamily(email, familyId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM invitations WHERE email = ? AND familyId = ? AND status = ?').get(email, familyId, 'PENDING');
  },

  listByFamily(familyId) {
    const db = getDatabase();
    return db.prepare('SELECT * FROM invitations WHERE familyId = ? ORDER BY createdAt DESC').all(familyId);
  },

  accept(id) {
    const db = getDatabase();
    db.prepare("UPDATE invitations SET status = 'ACCEPTED' WHERE id = ?").run(id);
    return Invitation.findById(id);
  },

  expire(id) {
    const db = getDatabase();
    db.prepare("UPDATE invitations SET status = 'EXPIRED' WHERE id = ?").run(id);
  },

  reject(id) {
    const db = getDatabase();
    db.prepare("UPDATE invitations SET status = 'REJECTED' WHERE id = ?").run(id);
  },
};

module.exports = Invitation;
