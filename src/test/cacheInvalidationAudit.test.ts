import { describe, it, expect } from 'vitest';
import { auditCacheInvalidations } from '@/lib/cacheInvalidationAudit';

describe('Cache Invalidation Audit (cacheInvalidationAudit)', () => {
  it('reports 100% healthy coverage when wildcard prefixes cover dependent keys', () => {
    const report = auditCacheInvalidations(
      [
        {
          mutation: 'customer.create',
          expectedInvalidations: ['customers:list', 'dashboard:metrics'],
          configuredInvalidations: ['customers:*', 'dashboard:*'],
        },
        {
          mutation: 'payment.record',
          expectedInvalidations: ['invoices:list', 'dashboard:metrics'],
          configuredInvalidations: ['invoices:*', 'dashboard:metrics'],
        },
      ],
      ['customers:list', 'invoices:list', 'dashboard:metrics']
    );

    expect(report.isHealthy).toBe(true);
    expect(report.coveragePercent).toBe(100);
    expect(report.findings).toEqual([]);
    expect(report.orphanedCacheKeys).toEqual([]);
  });

  it('flags missing financial invalidations as critical and detects orphaned keys', () => {
    const report = auditCacheInvalidations(
      [
        {
          mutation: 'payment.record',
          expectedInvalidations: ['invoices:list', 'dashboard:metrics'],
          configuredInvalidations: ['invoices:list'],
        },
        {
          mutation: 'customer.update',
          expectedInvalidations: ['customers:list'],
          configuredInvalidations: [],
        },
      ],
      ['invoices:list', 'stale:legacy-cache']
    );

    expect(report.isHealthy).toBe(false);
    expect(report.coveragePercent).toBe(0);
    expect(report.findings).toHaveLength(2);
    expect(report.findings[0].severity).toBe('critical');
    expect(report.findings[0].missingKeys).toEqual(['dashboard:metrics']);
    expect(report.findings[1].severity).toBe('warning');
    expect(report.orphanedCacheKeys).toEqual(['stale:legacy-cache']);
  });
});
