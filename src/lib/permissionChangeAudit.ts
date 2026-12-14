/**
 * LocalFlow AI — Workspace Permission Change Audit & Escalation Guard
 *
 * Validates workspace member role transitions (`owner`, `admin`, `member`),
 * blocks unauthorized privilege escalations or last-owner removals, and records
 * structured permission change audit events.
 */

import type { MemberRole } from '@/types/database';

export interface PermissionChangeRequest {
  workspaceId: string;
  actorId: string;
  actorRole: MemberRole;
  targetUserId: string;
  previousRole: MemberRole;
  newRole: MemberRole;
  currentOwnerCount: number;
}

export interface PermissionChangeAuditEvent {
  id: string;
  workspaceId: string;
  actorId: string;
  targetUserId: string;
  previousRole: MemberRole;
  newRole: MemberRole;
  isEscalation: boolean;
  severity: 'info' | 'warning' | 'critical';
  timestamp: string;
}

export interface PermissionValidationResult {
  allowed: boolean;
  reason?: string;
  isEscalation: boolean;
  severity: 'info' | 'warning' | 'critical';
}

const ROLE_RANK: Record<MemberRole, number> = {
  member: 1,
  admin: 2,
  owner: 3,
};

/**
 * Evaluates whether a workspace role change is authorized and classifies its risk.
 */
export function validatePermissionChange(
  req: PermissionChangeRequest
): PermissionValidationResult {
  const isEscalation = ROLE_RANK[req.newRole] > ROLE_RANK[req.previousRole];

  // 1. No-op transition
  if (req.previousRole === req.newRole) {
    return {
      allowed: true,
      isEscalation: false,
      severity: 'info',
    };
  }

  // 2. Members cannot change any roles
  if (req.actorRole === 'member') {
    return {
      allowed: false,
      reason: 'Insufficient privileges: workspace members cannot modify permissions.',
      isEscalation,
      severity: 'critical',
    };
  }

  // 3. Admins cannot grant owner or modify existing owners
  if (req.actorRole === 'admin' && (req.newRole === 'owner' || req.previousRole === 'owner')) {
    return {
      allowed: false,
      reason: 'Insufficient privileges: only workspace owners can assign or modify owner roles.',
      isEscalation,
      severity: 'critical',
    };
  }

  // 4. Prevent demoting the last remaining owner
  if (req.previousRole === 'owner' && req.newRole !== 'owner' && req.currentOwnerCount <= 1) {
    return {
      allowed: false,
      reason: 'Cannot demote the last remaining workspace owner.',
      isEscalation: false,
      severity: 'critical',
    };
  }

  return {
    allowed: true,
    isEscalation,
    severity: isEscalation ? 'warning' : 'info',
  };
}

export class PermissionChangeAuditor {
  private events: PermissionChangeAuditEvent[] = [];

  /**
   * Validates and logs a permission change if authorized; throws on policy violation.
   */
  applyAndAudit(req: PermissionChangeRequest): PermissionChangeAuditEvent {
    const validation = validatePermissionChange(req);
    if (!validation.allowed) {
      throw new Error(validation.reason || 'Permission change denied by policy.');
    }

    const event: PermissionChangeAuditEvent = {
      id: `perm-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      workspaceId: req.workspaceId,
      actorId: req.actorId,
      targetUserId: req.targetUserId,
      previousRole: req.previousRole,
      newRole: req.newRole,
      isEscalation: validation.isEscalation,
      severity: validation.severity,
      timestamp: new Date().toISOString(),
    };

    this.events.push(event);
    return event;
  }

  getEscalations(workspaceId?: string): PermissionChangeAuditEvent[] {
    return this.events.filter(
      (e) => e.isEscalation && (!workspaceId || e.workspaceId === workspaceId)
    );
  }

  getAll(workspaceId?: string): PermissionChangeAuditEvent[] {
    return workspaceId
      ? this.events.filter((e) => e.workspaceId === workspaceId)
      : [...this.events];
  }

  clear(): void {
    this.events = [];
  }
}

export const permissionChangeAuditor = new PermissionChangeAuditor();
