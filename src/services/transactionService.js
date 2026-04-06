/**
 * Transaction service — business logic for creating, listing, updating,
 * deleting, searching, and bulk-importing transactions.
 *
 * After creating a transaction, checks budgets and triggers alerts as needed.
 */

const Transaction = require('../models/Transaction');
const { NotFoundError, ForbiddenError, ValidationError } = require('../utils/errors');
const { hasPermission } = require('../middleware/rbac');
const { parse } = require('csv-parse/sync');
const { CATEGORIES } = require('../utils/helpers');
const logger = require('../utils/logger');

const transactionService = {
  /**
   * Create a new transaction.
   * Delegates alert checking to the caller (controller) since alert service
   * may have circular dependency.
   */
  create(userId, familyId, data) {
    const transaction = Transaction.create({
      ...data,
      userId,
      familyId,
    });
    logger.info(`Transaction successfully created (id: ${transaction.id}) by user ${userId}`);
    return transaction;
  },

  /**
   * List transactions with role-based filtering.
   * - OWNER / ADULT: see all family transactions
   * - LIMITED: own transactions only
   * - VIEWER: own transactions only (read-only)
   * - GUEST: shared transactions only
   */
  list(user, queryParams) {
    const filters = { ...queryParams };

    switch (user.role) {
      case 'OWNER':
      case 'ADULT':
        filters.familyId = user.familyId;
        break;
      case 'LIMITED':
      case 'VIEWER':
        filters.familyId = user.familyId;
        filters.userId = user.id;
        break;
      case 'GUEST':
        filters.familyId = user.familyId;
        filters.isShared = true;
        break;
      default:
        filters.userId = user.id;
    }

    return Transaction.list(filters);
  },

  /**
   * Get a single transaction, enforcing ownership/role rules.
   */
  getById(user, transactionId) {
    const txn = Transaction.findById(transactionId);
    if (!txn) throw new NotFoundError('Transaction');

    // Must be in the same family
    if (txn.familyId !== user.familyId) throw new NotFoundError('Transaction');

    // Role-based visibility
    if (user.role === 'LIMITED' || user.role === 'VIEWER') {
      if (txn.userId !== user.id) throw new ForbiddenError();
    }
    if (user.role === 'GUEST' && !txn.isShared) {
      throw new ForbiddenError();
    }

    return txn;
  },

  /**
   * Update a transaction (creator or OWNER only).
   */
  update(user, transactionId, data) {
    const txn = Transaction.findById(transactionId);
    if (!txn) throw new NotFoundError('Transaction');
    if (txn.familyId !== user.familyId) throw new NotFoundError('Transaction');

    // Only the creator or OWNER can update
    const canUpdateAny = hasPermission(user.role, 'transaction:update:any');
    const canUpdateOwn = hasPermission(user.role, 'transaction:update:own');

    if (txn.userId === user.id && !canUpdateOwn) {
      logger.warn(`User ${user.id} denied updating own transaction ${transactionId}`);
      throw new ForbiddenError();
    }
    if (txn.userId !== user.id && !canUpdateAny) {
      logger.warn(`User ${user.id} denied updating another user's transaction ${transactionId}`);
      throw new ForbiddenError();
    }

    const updated = Transaction.update(transactionId, data);
    logger.info(`Transaction ${transactionId} updated by user ${user.id}`);
    return updated;
  },

  /**
   * Soft-delete a transaction (creator or OWNER only).
   */
  delete(user, transactionId) {
    const txn = Transaction.findById(transactionId);
    if (!txn) throw new NotFoundError('Transaction');
    if (txn.familyId !== user.familyId) throw new NotFoundError('Transaction');

    const canDeleteAny = hasPermission(user.role, 'transaction:delete:any');
    const canDeleteOwn = hasPermission(user.role, 'transaction:delete:own');

    if (txn.userId === user.id && !canDeleteOwn) throw new ForbiddenError();
    if (txn.userId !== user.id && !canDeleteAny) throw new ForbiddenError();

    Transaction.softDelete(transactionId);
    logger.info(`Transaction ${transactionId} soft deleted by user ${user.id}`);
    return { message: 'Transaction deleted' };
  },

  /**
   * Bulk import transactions from CSV content.
   * Expected columns: amount, type, category, date, description, merchantName, tags, isShared
   * Returns { imported: number, errors: Array }
   */
  bulkImportCSV(userId, familyId, csvContent) {
    logger.info(`Starting bulk import for user ${userId} in family ${familyId}`);
    let records;
    try {
      records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (e) {
      logger.error(`CSV parsing failed: ${e.message}`);
      throw new ValidationError([{ field: 'csv', message: `CSV parse error: ${e.message}` }]);
    }

    const imported = [];
    const errors = [];

    records.forEach((row, idx) => {
      const rowNum = idx + 2; // +2 for header row and 0-index
      try {
        // Basic validation
        const amount = parseFloat(row.amount);
        if (isNaN(amount) || amount <= 0) {
          errors.push({ row: rowNum, field: 'amount', message: 'Invalid or non-positive amount' });
          return;
        }
        if (!['INCOME', 'EXPENSE'].includes(row.type?.toUpperCase())) {
          errors.push({ row: rowNum, field: 'type', message: 'Type must be INCOME or EXPENSE' });
          return;
        }
        if (!row.category || row.category.trim() === '') {
          errors.push({ row: rowNum, field: 'category', message: `Category is missing` });
          return;
        }
        if (!row.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
          errors.push({ row: rowNum, field: 'date', message: 'Date must be in YYYY-MM-DD format' });
          return;
        }

        const txn = Transaction.create({
          userId,
          familyId,
          amount,
          type: row.type.toUpperCase(),
          category: row.category.toUpperCase(),
          date: row.date,
          description: row.description || null,
          merchantName: row.merchantName || null,
          tags: row.tags ? row.tags.split(';').map(t => t.trim()) : [],
          isShared: row.isShared === 'true' || row.isShared === '1',
        });
        imported.push(txn);
      } catch (e) {
        errors.push({ row: rowNum, message: e.message });
      }
    });

    return { imported: imported.length, errors, total: records.length };
  },
};

module.exports = transactionService;
