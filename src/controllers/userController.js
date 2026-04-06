/**
 * User controller — profile, invitation, role management, family members.
 */

const userService = require('../services/userService');
const { validateInvite, validateProfileUpdate, validateRoleUpdate } = require('../validators/userValidator');
const { ValidationError } = require('../utils/errors');
const logger = require('../utils/logger');

const userController = {
  /** GET /api/users/profile */
  getProfile(req, res, next) {
    try {
      const profile = userService.getProfile(req.user.id);
      res.json(profile);
    } catch (err) {
      next(err);
    }
  },

  /** PATCH /api/users/profile */
  updateProfile(req, res, next) {
    logger.info(`Profile update requested by user ${req.user.id}`);
    try {
      const { error, value } = validateProfileUpdate(req.body);
      if (error) {
        logger.warn(`Profile validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const profile = userService.updateProfile(req.user.id, value);
      res.json(profile);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/users/search */
  searchUsers(req, res, next) {
    try {
      const { q } = req.query;
      const results = userService.searchUsers(q);
      res.json(results);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/users/invitations */
  getInvitations(req, res, next) {
    try {
      const invitations = userService.getMyInvitations(req.user.id);
      res.json(invitations);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/users/invitations/:id/reject */
  rejectInvitation(req, res, next) {
    try {
      const { id } = req.params;
      const result = userService.rejectInvitation(req.user.id, id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/users/invite */
  inviteMember(req, res, next) {
    logger.info(`User ${req.user.id} attempting to dispatch invite`);
    try {
      const { error, value } = validateInvite(req.body);
      if (error) {
        logger.warn(`Invite validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const invitation = userService.inviteMember(req.user.id, value);
      res.status(201).json(invitation);
    } catch (err) {
      next(err);
    }
  },

  /** PATCH /api/users/:userId/role */
  changeRole(req, res, next) {
    logger.info(`User ${req.user.id} modifying role for member ${req.params.userId}`);
    try {
      const { error, value } = validateRoleUpdate(req.body);
      if (error) {
        logger.warn(`Role update validation failed: ${JSON.stringify(error)}`);
        throw new ValidationError(error);
      }

      const user = userService.changeRole(req.user.id, req.params.userId, value.role);
      res.json(user);
    } catch (err) {
      next(err);
    }
  },

  /** GET /api/users/family-members */
  getFamilyMembers(req, res, next) {
    try {
      const members = userService.getFamilyMembers(req.user.familyId);
      res.json(members);
    } catch (err) {
      next(err);
    }
  },

  /** POST /api/users/withdraw */
  withdrawFromFamily(req, res, next) {
    logger.info(`User ${req.user.id} requesting withdrawal from family`);
    try {
      const result = userService.withdrawFromFamily(req.user.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = userController;
