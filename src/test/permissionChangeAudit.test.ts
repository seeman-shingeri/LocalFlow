import { describe, it, expect, beforeEach } from 'vitest';
import {
  validatePermissionChange,
  PermissionChangeAuditor,
} from '@/lib/permissionChangeAudit';

describe('Workspace Permission Change Audit (permissionChangeAudit)', () => {
  let auditor: PermissionChangeAuditor;

  beforeEach(() => {
    auditor = new PermissionChangeAuditor();
  });

  it('blocks members from modifying roles and admins from assigning owner role', () => {
    const memberAttempt = validatePermissionChange({
      workspaceId: 'ws-1',
      actorId: 'usr-member',
      actorRole: 'member',
      targetUserId: 'usr-target',
      previousRole: 'member',
      newRole: 'admin',
      currentOwnerCount: 1,
    });
    expect(memberAttempt.allowed).toBe(false);
    expect(memberAttempt.severity).toBe('critical');

    const adminOwnerAttempt = validatePermissionChange({
      workspaceId: 'ws-1',
      actorId: 'usr-admin',
      actorRole: 'admin',
      targetUserId: 'usr-target',
      previousRole: 'member',
      newRole: 'owner',
      currentOwnerCount: 1,
    });
    expect(adminOwnerAttempt.allowed).toBe(false);
    expect(adminOwnerAttempt.reason).toContain('only workspace owners');
  });

  it('prevents demoting the last remaining workspace owner', () => {
    const lastOwnerDemotion = validatePermissionChange({
      workspaceId: 'ws-1',
      actorId: 'usr-owner',
      actorRole: 'owner',
      targetUserId: 'usr-owner',
      previousRole: 'owner',
      newRole: 'admin',
      currentOwnerCount: 1,
    });

    expect(lastOwnerDemotion.allowed).toBe(false);
    expect(lastOwnerDemotion.reason).toContain('last remaining workspace owner');
  });

  it('audits authorized role escalations and records warning severity', () => {
    const evt = auditor.applyAndAudit({
      workspaceId: 'ws-1',
      actorId: 'usr-owner',
      actorRole: 'owner',
      targetUserId: 'usr-staff',
      previousRole: 'member',
      newRole: 'admin',
      currentOwnerCount: 1,
    });

    expect(evt.isEscalation).toBe(true);
    expect(evt.severity).toBe('warning');
    expect(auditor.getEscalations('ws-1')).toHaveLength(1);
  });

  it('throws when applying an unauthorized permission transition', () => {
    expect(() =>
      auditor.applyAndAudit({
        workspaceId: 'ws-1',
        actorId: 'usr-member',
        actorRole: 'member',
        targetUserId: 'usr-member',
        previousRole: 'member',
        newRole: 'owner',
        currentOwnerCount: 1,
      })
    ).toThrow('Insufficient privileges');
  });
});
