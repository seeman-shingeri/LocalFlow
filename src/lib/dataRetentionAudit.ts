/**
 * LocalFlow AI — Data Retention Policy Audit & Compliance Engine
 *
 * Evaluates workspace records against configurable retention windows,
 * identifies expired logs/archived records eligible for cleanup, and protects
 * statutory financial records (invoices, payments) from premature deletion.
 */

export type RetentionEntityType =
  | 'ai_usage_logs'
  | 'communication_logs'
  | 'archived_customers'
  | 'invoices'
  | 'payments';

export interface RetentionPolicyRule {
  entityType: RetentionEntityType;
  retentionDays: number;
  action: 'purge' | 'archive' | 'retain_statutory';
  legalHoldProtected?: boolean;
}

export interface RetentionCandidateRecord {
  id: string;
  entityType: RetentionEntityType;
  createdAt: string;
  legalHold?: boolean;
}

export interface RetentionAuditReport {
  evaluatedAt: string;
  totalEvaluated: number;
  eligibleForPurge: RetentionCandidateRecord[];
  eligibleForArchive: RetentionCandidateRecord[];
  protectedRecords: RetentionCandidateRecord[];
  violations: string[];
}

export const DEFAULT_RETENTION_POLICIES: Record<RetentionEntityType, RetentionPolicyRule> = {
  ai_usage_logs: {
    entityType: 'ai_usage_logs',
    retentionDays: 90,
    action: 'purge',
  },
  communication_logs: {
    entityType: 'communication_logs',
    retentionDays: 365,
    action: 'archive',
  },
  archived_customers: {
    entityType: 'archived_customers',
    retentionDays: 730,
    action: 'archive',
  },
  invoices: {
    entityType: 'invoices',
    retentionDays: 2555, // ~7 years financial compliance
    action: 'retain_statutory',
    legalHoldProtected: true,
  },
  payments: {
    entityType: 'payments',
    retentionDays: 2555,
    action: 'retain_statutory',
    legalHoldProtected: true,
  },
};

/**
 * Calculates age in whole calendar days between createdAt and referenceDate.
 */
export function calculateRecordAgeDays(
  createdAt: string,
  referenceDate: Date = new Date()
): number {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return 0;
  const diffMs = referenceDate.getTime() - createdMs;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Audits candidate records against retention policy rules.
 */
export function auditDataRetention(
  records: RetentionCandidateRecord[],
  policies: Record<RetentionEntityType, RetentionPolicyRule> = DEFAULT_RETENTION_POLICIES,
  referenceDate: Date = new Date()
): RetentionAuditReport {
  const eligibleForPurge: RetentionCandidateRecord[] = [];
  const eligibleForArchive: RetentionCandidateRecord[] = [];
  const protectedRecords: RetentionCandidateRecord[] = [];
  const violations: string[] = [];

  for (const record of records) {
    const rule = policies[record.entityType];
    if (!rule) continue;

    // Statutory or explicit legal hold protection
    if (record.legalHold || rule.legalHoldProtected || rule.action === 'retain_statutory') {
      protectedRecords.push(record);
      continue;
    }

    const ageDays = calculateRecordAgeDays(record.createdAt, referenceDate);
    if (ageDays > rule.retentionDays) {
      if (rule.action === 'purge') {
        eligibleForPurge.push(record);
      } else if (rule.action === 'archive') {
        eligibleForArchive.push(record);
      }
    }
  }

  // Flag if any statutory policy was misconfigured below 5 years (1825 days)
  for (const entity of ['invoices', 'payments'] as RetentionEntityType[]) {
    const rule = policies[entity];
    if (rule && rule.retentionDays < 1825) {
      violations.push(
        `Policy violation: "${entity}" retention (${rule.retentionDays}d) is below 5-year statutory minimum (1825d).`
      );
    }
  }

  return {
    evaluatedAt: referenceDate.toISOString(),
    totalEvaluated: records.length,
    eligibleForPurge,
    eligibleForArchive,
    protectedRecords,
    violations,
  };
}
