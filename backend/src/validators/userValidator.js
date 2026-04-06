/**
 * Joi validation schemas for user-related endpoints.
 */

const Joi = require('joi');
const { ROLES } = require('../utils/helpers');

const signupSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Must be a valid email address',
    'any.required': 'Email is required',
  }),
  password: Joi.string().min(8).max(128).required().messages({
    'string.min': 'Password must be at least 8 characters',
    'any.required': 'Password is required',
  }),
  firstName: Joi.string().min(1).max(100).required(),
  lastName: Joi.string().min(1).max(100).required(),
  familyName: Joi.string().min(1).max(200).optional(),
  familyType: Joi.string().valid('INDIVIDUAL', 'FAMILY', 'ROOMMATES').optional().default('INDIVIDUAL'),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const inviteSchema = Joi.object({
  email: Joi.string().email().required(),
  role: Joi.string().valid(...ROLES).optional().default('ADULT'),
});

const updateProfileSchema = Joi.object({
  firstName: Joi.string().min(1).max(100).optional(),
  lastName: Joi.string().min(1).max(100).optional(),
  lowBalanceThreshold: Joi.number().min(0).optional(),
});

const updateRoleSchema = Joi.object({
  role: Joi.string().valid(...ROLES).required(),
});

/**
 * Helper: validate data against a schema and return a standard result.
 * @param {Joi.ObjectSchema} schema
 * @param {object} data
 * @returns {{ error: Array|null, value: object }}
 */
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

const acceptInvitationSchema = Joi.object({
  password: Joi.string().min(8).max(128).optional().messages({
    'string.min': 'Password must be at least 8 characters',
  }),
  firstName: Joi.string().min(1).max(100).optional().default('New'),
  lastName: Joi.string().min(1).max(100).optional().default('Member'),
});

module.exports = {
  validateSignup: (data) => validate(signupSchema, data),
  validateLogin: (data) => validate(loginSchema, data),
  validateInvite: (data) => validate(inviteSchema, data),
  validateProfileUpdate: (data) => validate(updateProfileSchema, data),
  validateRoleUpdate: (data) => validate(updateRoleSchema, data),
  validateAcceptInvitation: (data) => validate(acceptInvitationSchema, data),
};
