/**
 * Joi validation schemas for budget endpoints.
 */

const Joi = require('joi');
const { BUDGET_PERIODS, CATEGORIES } = require('../utils/helpers');

const createBudgetSchema = Joi.object({
  category: Joi.string().trim().min(1).max(100).required().messages({
    'string.empty': 'Category name cannot be empty',
  }),
  amountLimit: Joi.number().positive().precision(2).required().messages({
    'number.positive': 'Budget limit must be positive',
  }),
  alertThresholdPercentage: Joi.number().integer().min(0).max(100).optional().default(80),
  period: Joi.string().valid(...BUDGET_PERIODS).required(),
  startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  isActive: Joi.boolean().optional().default(true),
  description: Joi.string().max(500).optional().allow(''),
});

const updateBudgetSchema = Joi.object({
  amountLimit: Joi.number().positive().precision(2).optional(),
  alertThresholdPercentage: Joi.number().integer().min(0).max(100).optional(),
  period: Joi.string().valid(...BUDGET_PERIODS).optional(),
  startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
  isActive: Joi.boolean().optional(),
  description: Joi.string().max(500).optional().allow(''),
}).min(1);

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
  validateCreateBudget: (data) => validate(createBudgetSchema, data),
  validateUpdateBudget: (data) => validate(updateBudgetSchema, data),
};
