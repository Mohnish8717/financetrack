/**
 * Joi validation schemas for transaction endpoints.
 */

const Joi = require('joi');
const { CATEGORIES, TRANSACTION_TYPES } = require('../utils/helpers');

const createTransactionSchema = Joi.object({
  amount: Joi.number().positive().precision(2).required().messages({
    'number.positive': 'Amount must be positive',
    'any.required': 'Amount is required',
  }),
  type: Joi.string().valid(...TRANSACTION_TYPES).required().messages({
    'any.only': `Type must be one of: ${TRANSACTION_TYPES.join(', ')}`,
  }),
  category: Joi.string().trim().min(1).max(100).required().messages({
    'string.empty': 'Category is required',
  }),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Date must be in YYYY-MM-DD format',
  }),
  time: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  description: Joi.string().max(500).optional().allow(''),
  merchantName: Joi.string().max(200).optional().allow(''),
  tags: Joi.array().items(Joi.string().max(50)).max(10).optional(),
  isShared: Joi.boolean().optional().default(false),
  receiptUrl: Joi.string().uri().optional().allow(''),
});

const updateTransactionSchema = Joi.object({
  amount: Joi.number().positive().precision(2).optional(),
  type: Joi.string().valid(...TRANSACTION_TYPES).optional(),
  category: Joi.string().trim().min(1).max(100).optional(),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
  time: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  description: Joi.string().max(500).optional().allow(''),
  merchantName: Joi.string().max(200).optional().allow(''),
  tags: Joi.array().items(Joi.string().max(50)).max(10).optional(),
  isShared: Joi.boolean().optional(),
  receiptUrl: Joi.string().uri().optional().allow(''),
}).min(1);

const listTransactionsSchema = Joi.object({
  page: Joi.number().integer().min(1).optional().default(1),
  limit: Joi.number().integer().min(1).max(100).optional().default(20),
  sortBy: Joi.string().valid('date', 'amount', 'category', 'createdAt').optional().default('date'),
  sortOrder: Joi.string().valid('ASC', 'DESC').optional().default('DESC'),
  startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
  category: Joi.alternatives().try(Joi.string().allow(''), Joi.array().items(Joi.string())).optional(),
  type: Joi.string().valid(...TRANSACTION_TYPES, '').optional(),
  minAmount: Joi.number().min(0).optional(),
  maxAmount: Joi.number().min(0).optional(),
  merchantName: Joi.string().optional(),
  tag: Joi.string().optional(),
  isShared: Joi.boolean().optional(),
  search: Joi.string().allow('').optional(),
});

function validate(schema, data) {
  const { error, value } = schema.validate(data, { abortEarly: false, stripUnknown: true });
  if (error) {
    const details = error.details.map(d => ({
      field: d.path.join('.'),
      message: d.message.replace(/"/g, ''),
    }));
    return { error: details, value: null };
  }
  return { error: null, value };
}

module.exports = {
  validateCreateTransaction: (data) => validate(createTransactionSchema, data),
  validateUpdateTransaction: (data) => validate(updateTransactionSchema, data),
  validateListTransactions: (data) => validate(listTransactionsSchema, data),
};
