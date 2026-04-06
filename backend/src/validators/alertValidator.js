/**
 * Joi validation schemas for alert-related endpoints.
 */

const Joi = require('joi');

const updatePreferencesSchema = Joi.object({
  budgetThreshold: Joi.boolean().optional(),
  budgetExceeded: Joi.boolean().optional(),
  anomalyDetection: Joi.boolean().optional(),
  monthlySummary: Joi.boolean().optional(),
  recurringPayment: Joi.boolean().optional(),
  lowBalance: Joi.boolean().optional(),
  paymentDue: Joi.boolean().optional(),
  channels: Joi.array().items(Joi.string().valid('IN_APP', 'EMAIL', 'SMS')).optional(),
  quietHoursStart: Joi.string().pattern(/^\d{2}:\d{2}$/).optional(),
  quietHoursEnd: Joi.string().pattern(/^\d{2}:\d{2}$/).optional(),
  frequency: Joi.string().valid('REAL_TIME', 'DAILY_DIGEST', 'WEEKLY').optional(),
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
  validateUpdatePreferences: (data) => validate(updatePreferencesSchema, data),
};
