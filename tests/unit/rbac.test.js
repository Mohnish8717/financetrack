/**
 * Unit tests for RBAC middleware — permission matrix validation.
 */

const { hasPermission, PERMISSIONS } = require('../../src/middleware/rbac');

describe('RBAC Permission Matrix', () => {
  describe('OWNER role', () => {
    it('should have all permissions', () => {
      for (const feature of Object.keys(PERMISSIONS)) {
        expect(hasPermission('OWNER', feature)).toBe(true);
      }
    });
  });

  describe('GUEST role', () => {
    it('should NOT be able to create transactions', () => {
      expect(hasPermission('GUEST', 'transaction:create')).toBe(false);
    });

    it('should NOT be able to create budgets', () => {
      expect(hasPermission('GUEST', 'budget:create')).toBe(false);
    });

    it('should be able to read shared expenses', () => {
      expect(hasPermission('GUEST', 'shared-expense:read')).toBe(true);
    });

    it('should be able to settle shared expenses', () => {
      expect(hasPermission('GUEST', 'shared-expense:settle')).toBe(true);
    });

    it('should be able to read alerts', () => {
      expect(hasPermission('GUEST', 'alert:read')).toBe(true);
    });

    it('should NOT be able to view dashboard', () => {
      expect(hasPermission('GUEST', 'dashboard:overview')).toBe(false);
    });
  });

  describe('VIEWER role', () => {
    it('should NOT be able to create transactions', () => {
      expect(hasPermission('VIEWER', 'transaction:create')).toBe(false);
    });

    it('should be able to read own transactions', () => {
      expect(hasPermission('VIEWER', 'transaction:read:own')).toBe(true);
    });

    it('should NOT be able to update transactions', () => {
      expect(hasPermission('VIEWER', 'transaction:update:own')).toBe(false);
    });

    it('should be able to view dashboard', () => {
      expect(hasPermission('VIEWER', 'dashboard:overview')).toBe(true);
    });

    it('should NOT be able to view net worth', () => {
      expect(hasPermission('VIEWER', 'dashboard:networth')).toBe(false);
    });
  });

  describe('LIMITED role', () => {
    it('should be able to create transactions', () => {
      expect(hasPermission('LIMITED', 'transaction:create')).toBe(true);
    });

    it('should NOT be able to view family transactions', () => {
      expect(hasPermission('LIMITED', 'transaction:read:family')).toBe(false);
    });

    it('should NOT be able to create budgets', () => {
      expect(hasPermission('LIMITED', 'budget:create')).toBe(false);
    });

    it('should NOT be able to invite users', () => {
      expect(hasPermission('LIMITED', 'user:invite')).toBe(false);
    });
  });

  describe('ADULT role', () => {
    it('should be able to create transactions', () => {
      expect(hasPermission('ADULT', 'transaction:create')).toBe(true);
    });

    it('should be able to view family transactions', () => {
      expect(hasPermission('ADULT', 'transaction:read:family')).toBe(true);
    });

    it('should NOT be able to create budgets', () => {
      expect(hasPermission('ADULT', 'budget:create')).toBe(false);
    });

    it('should NOT be able to manage roles', () => {
      expect(hasPermission('ADULT', 'user:manage-roles')).toBe(false);
    });

    it('should be able to view members', () => {
      expect(hasPermission('ADULT', 'user:view-members')).toBe(true);
    });
  });

  describe('Unknown permissions', () => {
    it('should return false for unknown features', () => {
      expect(hasPermission('OWNER', 'nonexistent:feature')).toBe(false);
    });

    it('should return false for unknown roles', () => {
      expect(hasPermission('SUPERADMIN', 'transaction:create')).toBe(false);
    });
  });
});
