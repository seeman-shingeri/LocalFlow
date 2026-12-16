import { describe, it, expect } from 'vitest';
import {
  auditDataRetention,
  calculateRecordAgeDays,
  DEFAULT_RETENTION_POLICIES,
  RetentionCandidateRecord,
} from '@/lib/dataRetentionAudit';

describe('Data Retention Policy Audit (dataRetentionAudit)', () => {
  const refDate = new Date('2026-12-16T00:00:00.000Z');

  it('calculates record age in calendar days accurately', () => {
    expect(calculateRecordAgeDays('2026-12-06T00:00:00.000Z', refDate)).toBe(10);
    expect(calculateRecordAgeDays('invalid-date', refDate)).toBe(0);
  });

  it('identifies expired logs for purge/archive while protecting statutory financial records', () => {
    const records: RetentionCandidateRecord[] = [
      { id: 'ai-old', entityType: 'ai_usage_logs', createdAt: '2026-01-01T00:00:00.000Z' }, // > 90d
      { id: 'ai-fresh', entityType: 'ai_usage_logs', createdAt: '2026-12-01T00:00:00.000Z' }, // < 90d
      { id: 'comm-old', entityType: 'communication_logs', createdAt: '2025-01-01T00:00:00.000Z' }, // > 365d
      { id: 'inv-old', entityType: 'invoices', createdAt: '2020-01-01T00:00:00.000Z' }, // statutory protected
      { id: 'comm-hold', entityType: 'communication_logs', createdAt: '2024-01-01T00:00:00.000Z', legalHold: true },
    ];

    const report = auditDataRetention(records, DEFAULT_RETENTION_POLICIES, refDate);

    expect(report.eligibleForPurge.map((r) => r.id)).toEqual(['ai-old']);
    expect(report.eligibleForArchive.map((r) => r.id)).toEqual(['comm-old']);
    expect(report.protectedRecords.map((r) => r.id)).toEqual(['inv-old', 'comm-hold']);
    expect(report.violations).toEqual([]);
  });

  it('flags policy violation when invoice or payment retention is set below 5 years', () => {
    const unsafePolicies = {
      ...DEFAULT_RETENTION_POLICIES,
      invoices: {
        ...DEFAULT_RETENTION_POLICIES.invoices,
        retentionDays: 365,
      },
    };

    const report = auditDataRetention([], unsafePolicies, refDate);
    expect(report.violations).toHaveLength(1);
    expect(report.violations[0]).toContain('invoices');
  });
});
