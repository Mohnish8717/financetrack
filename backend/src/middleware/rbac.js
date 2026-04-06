/**
 * Role-Based Access Control (RBAC) middleware.
 *
 * Defines a permission matrix of 25+ features × 5 roles and exposes a
 * factory function `requirePermission(feature)` that returns Express middleware.
 */

const { ForbiddenError } = require('../utils/errors');

// ─── Permission Matrix ────────────────────────────────────────────────
// true = allowed, false = denied
const PERMISSIONS = {
  // Transaction permissions
  'transaction:create':       { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
  'transaction:read:own':     { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'transaction:read:family':  { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: false },
  'transaction:update:own':   { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
  'transaction:update:any':   { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'transaction:delete:own':   { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
  'transaction:delete:any':   { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'transaction:import':       { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },

  // Budget permissions
  'budget:create':            { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'budget:read':              { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'budget:update':            { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'budget:delete':            { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },

  // Alert permissions
  'alert:read':               { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: true },
  'alert:update':             { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: true },
  'alert:preferences':        { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: true },

  // Dashboard / analytics
  'dashboard:overview':       { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'dashboard:category':       { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'dashboard:trends':         { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'dashboard:networth':       { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: false },

  // User management
  'user:invite':              { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'user:manage-roles':        { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'user:view-members':        { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: false },
  'user:profile:read':        { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: true },
  'user:profile:update':      { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },

  // Family management
  'family:create':            { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'family:update':            { OWNER: true,  ADULT: false, LIMITED: false, VIEWER: false, GUEST: false },
  'family:read':              { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: true },

  // Shared expenses
  'shared-expense:create':    { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: true },
  'shared-expense:read':      { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: true },
  'shared-expense:settle':    { OWNER: true,  ADULT: true,  LIMITED: false, VIEWER: false, GUEST: true },

  // Recurring transactions
  'recurring:create':         { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
  'recurring:read':           { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: true,  GUEST: false },
  'recurring:update':         { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
  'recurring:delete':         { OWNER: true,  ADULT: true,  LIMITED: true,  VIEWER: false, GUEST: false },
};

/**
 * Factory: returns middleware that denies access unless the user's role has the
 * given permission.
 * @param {string} feature - Key in PERMISSIONS, e.g. 'budget:create'
 */
function requirePermission(feature) {
  return (req, _res, next) => {
    const role = req.user?.role;
    const featurePerms = PERMISSIONS[feature];

    if (!featurePerms) {
      // Unknown feature → deny by default (fail-secure)
      return next(new ForbiddenError(`Unknown permission: ${feature}`));
    }

    if (!featurePerms[role]) {
      return next(new ForbiddenError());
    }

    next();
  };
}

/**
 * Check a permission programmatically (non-middleware).
 * @returns {boolean}
 */
function hasPermission(role, feature) {
  return !!PERMISSIONS[feature]?.[role];
}

module.exports = { requirePermission, hasPermission, PERMISSIONS };
