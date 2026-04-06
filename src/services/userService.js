/**
 * User service — registration, authentication, invitation, and role management.
 */

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Family = require('../models/Family');
const Invitation = require('../models/Invitation');
const { generateToken } = require('../middleware/auth');
const { ConflictError, NotFoundError, UnauthorizedError, ValidationError, ForbiddenError } = require('../utils/errors');
const logger = require('../utils/logger');

const SALT_ROUNDS = 10;

const userService = {
  /**
   * Register a new user and create their family/household.
   * The first user of a family becomes the OWNER.
   */
  async signup(data) {
    const existing = User.findByEmail(data.email);
    if (existing) throw new ConflictError('Email already registered');

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    // Create family first
    const family = Family.create({
      name: data.familyName || `${data.firstName}'s Family`,
      ownerId: null, // will be set after user creation
      type: data.familyType || 'INDIVIDUAL',
    });

    // Create user as OWNER of that family
    const user = User.create({
      email: data.email,
      passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'OWNER',
      familyId: family.id,
    });

    // Update family owner
    Family.update(family.id, {});
    const db = require('../config/database').getDatabase();
    db.prepare('UPDATE families SET ownerId = ? WHERE id = ?').run(user.id, family.id);

    const token = generateToken(user);
    return { user: User.sanitize(user), token };
  },

  /**
   * Authenticate a user by email/password.
   */
  async login(data) {
    const user = User.findByEmail(data.email);
    if (!user) throw new UnauthorizedError('Invalid email or password');
    if (user.status !== 'ACTIVE') throw new UnauthorizedError('Account is not active');

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) throw new UnauthorizedError('Invalid email or password');

    const token = generateToken(user);
    return { user: User.sanitize(user), token };
  },

  /**
   * Get user profile.
   */
  getProfile(userId) {
    const user = User.findById(userId);
    if (!user) throw new NotFoundError('User');
    return User.sanitize(user);
  },

  /**
   * Update own profile.
   */
  updateProfile(userId, data) {
    const user = User.update(userId, data);
    if (!user) throw new NotFoundError('User');
    return User.sanitize(user);
  },

  /**
   * Search users by email or name.
   */
  searchUsers(query) {
    if (!query || query.length < 2) return [];
    return User.searchUsers(query);
  },

  /**
   * Get pending invitations for a user by their email.
   */
  getMyInvitations(userId) {
    const user = User.findById(userId);
    if (!user) throw new NotFoundError('User');
    return Invitation.findByEmail(user.email);
  },

  /**
   * Invite a new member to the family (OWNER only).
   */
  inviteMember(inviterId, data) {
    const inviter = User.findById(inviterId);
    if (!inviter) throw new NotFoundError('User');

    // Check if email is already in the family
    const existing = User.findByEmail(data.email);
    if (existing && existing.familyId === inviter.familyId) {
      logger.warn(`User ${inviterId} attempted to invite an already existing family member ${data.email}`);
      throw new ConflictError('User is already a member of this family');
    }

    // Check if there is already a pending invitation
    const pendingInvite = Invitation.findByEmailAndFamily(data.email, inviter.familyId);
    if (pendingInvite) {
      throw new ConflictError('A pending invitation already exists for this user. Wait for them to accept or reject it.');
    }

    const invitation = Invitation.create({
      familyId: inviter.familyId,
      email: data.email,
      role: data.role || 'ADULT',
      invitedBy: inviterId,
    });
    
    logger.info(`Invitation spawned by user ${inviterId} for ${data.email}`);
    return invitation;
  },

  /**
   * Accept an invitation using a token.
   */
  async acceptInvitation(token, userData) {
    const invitation = Invitation.findByToken(token);
    if (!invitation) throw new NotFoundError('Invitation');

    // Check expiry
    if (new Date(invitation.expiresAt) < new Date()) {
      Invitation.expire(invitation.id);
      logger.warn(`Invitation ${invitation.id} has expired`);
      throw new ValidationError([{ field: 'token', message: 'Invitation has expired' }]);
    }

    let user = User.findByEmail(invitation.email);

    if (user) {
      // Existing user: just update family and role
      User.update(user.id, { familyId: invitation.familyId, role: invitation.role });
      user = User.findById(user.id);
    } else {
      // New user: register them
      if (!userData.password) {
        throw new ValidationError([{ field: 'password', message: 'Password is required for new users' }]);
      }
      const passwordHash = await bcrypt.hash(userData.password, SALT_ROUNDS);
      user = User.create({
        email: invitation.email,
        passwordHash,
        firstName: userData.firstName || 'New',
        lastName: userData.lastName || 'Member',
        role: invitation.role,
        familyId: invitation.familyId,
      });
    }

    Invitation.accept(invitation.id);
    logger.info(`User ${user.id} accepted invitation to family ${invitation.familyId}`);

    const tokenPayload = { id: user.id, email: user.email, role: user.role, familyId: user.familyId };
    return {
      user: User.sanitize(user),
      token: generateToken(tokenPayload),
    };
  },

  /**
   * Reject an invitation.
   */
  rejectInvitation(userId, invitationId) {
    const user = User.findById(userId);
    const invitation = Invitation.findById(invitationId);
    
    if (!invitation || invitation.email !== user.email) {
      throw new ForbiddenError('You can only reject invitations sent to your email.');
    }

    Invitation.reject(invitationId);
    logger.info(`User ${userId} rejected invitation ${invitationId}`);
    return { success: true };
  },

  /**
   * Change a member's role (OWNER only).
   */
  changeRole(requesterId, targetUserId, newRole) {
    const requester = User.findById(requesterId);
    const target = User.findById(targetUserId);
    if (!target) throw new NotFoundError('User');

    // Must be in the same family
    if (requester.familyId !== target.familyId) {
      logger.warn(`User ${requesterId} attempted to change role for an out-of-family user ${targetUserId}`);
      throw new ForbiddenError('Cannot manage users outside your family');
    }

    // Cannot change own role
    if (requesterId === targetUserId) {
      logger.warn(`User ${requesterId} attempted to change their own role`);
      throw new ForbiddenError('Cannot change your own role');
    }

    const updated = User.update(targetUserId, { role: newRole });
    logger.info(`User ${targetUserId} role updated to ${newRole} by user ${requesterId}`);
    return User.sanitize(updated);
  },

  /**
   * List family members (OWNER and ADULT only).
   */
  getFamilyMembers(familyId) {
    return User.findByFamilyId(familyId);
  },

  /**
   * Withdraw from the current family (all roles except OWNER).
   */
  withdrawFromFamily(userId) {
    const user = User.findById(userId);
    if (!user) throw new NotFoundError('User');
    if (!user.familyId) {
      throw new ValidationError([{ field: 'family', message: 'You are not a member of any family' }]);
    }
    if (user.role === 'OWNER') {
      throw new ForbiddenError('Family owner cannot withdraw. Transfer ownership or delete the family first.');
    }

    User.update(userId, { familyId: null, role: 'OWNER' }); // reset to default role for personal account
    logger.info(`User ${userId} withdrew from family ${user.familyId}`);
    const updatedUser = User.findById(userId);
    const { generateToken } = require('../middleware/auth');
    const tokenPayload = { id: updatedUser.id, email: updatedUser.email, role: updatedUser.role, familyId: updatedUser.familyId };
    return {
      user: User.sanitize(updatedUser),
      token: generateToken(tokenPayload),
    };
  },
};

module.exports = userService;
