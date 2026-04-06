/**
 * Transaction controller — CRUD, search, CSV import.
 * After creating a transaction, triggers alert checks.
 */

const transactionService = require('../services/transactionService');
const alertService = require('../services/alertService');
const { validateCreateTransaction, validateUpdateTransaction, validateListTransactions } = require('../validators/transactionValidator');
const { ValidationError } = require('../utils/errors');
const multer = require('multer');
const logger = require('../utils/logger');

// Multer config for CSV upload (in-memory storage)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const transactionController = {
  /** POST /api/transactions */
  create(req, res, next) {
    logger.info(`Validating transaction creation request by user ${req.user.id}`);
    try {
      const { error, value } = validateCreateTransaction(req.body);
      if (error) {
        logger.warn(`Transaction validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const transaction = transactionService.create(req.user.id, req.user.familyId, value);

      // Trigger alert checks asynchronously (non-blocking)
      setImmediate(() => {
        try {
          alertService.checkAnomaly(transaction);
          alertService.runAlertChecks(req.user.id, req.user.familyId);
        } catch (_) { /* ignore alert errors */ }
      });

      res.status(201).json(transaction);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/transactions */
  list(req, res, next) {
    try {
      const { error, value } = validateListTransactions(req.query);
      if (error) throw new ValidationError(error);

      const result = transactionService.list(req.user, value);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/transactions/:id */
  getById(req, res, next) {
    try {
      const transaction = transactionService.getById(req.user, req.params.id);
      res.json(transaction);
    } catch (err) {
      next(err);
    }
  },

  /** PUT /api/transactions/:id */
  update(req, res, next) {
    try {
      const { error, value } = validateUpdateTransaction(req.body);
      if (error) throw new ValidationError(error);

      const transaction = transactionService.update(req.user, req.params.id, value);
      res.json(transaction);
    } catch (err) {
      next(err);
    }
  },

  /** DELETE /api/transactions/:id */
  delete(req, res, next) {
    try {
      const result = transactionService.delete(req.user, req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/transactions/import — CSV upload */
  uploadMiddleware: upload.single('file'),
  import(req, res, next) {
    try {
      if (!req.file) {
        throw new ValidationError([{ field: 'file', message: 'CSV file is required' }]);
      }
      const csvContent = req.file.buffer.toString('utf-8');
      const result = transactionService.bulkImportCSV(req.user.id, req.user.familyId, csvContent);

      // Trigger alert checks after bulk import
      setImmediate(() => {
        try {
          alertService.runAlertChecks(req.user.id, req.user.familyId);
        } catch (_) { /* ignore */ }
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = transactionController;
