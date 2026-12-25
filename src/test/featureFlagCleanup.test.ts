import { describe, it, expect } from 'vitest';
import {
  auditFeatureFlagsForCleanup,
  ManagedFeatureFlag,
} from '@/lib/featureFlagCleanup';

describe('Feature Flag Cleanup & Staleness Auditor (featureFlagCleanup)', () => {
  const refDate = new Date('2026-12-25T00:00:00.000Z');

  it('identifies fully rolled out, stale disabled, and unreferenced flags while preserving active rollouts', () => {
    const flags: ManagedFeatureFlag[] = [
      {
        key: 'old_full_rollout',
        description: 'Rolled out 6 months ago',
        enabled: true,
        rolloutPercentage: 100,
        lastModifiedAt: '2026-06-01T00:00:00.000Z',
      },
      {
        key: 'dead_experiment',
        description: 'Disabled experiment',
        enabled: false,
        lastModifiedAt: '2026-05-01T00:00:00.000Z',
      },
      {
        key: 'orphan_flag',
        description: 'Never referenced in code',
        enabled: true,
        rolloutPercentage: 25,
        lastModifiedAt: '2026-12-20T00:00:00.000Z',
      },
      {
        key: 'active_beta',
        description: 'Ongoing 20% rollout',
        enabled: true,
        rolloutPercentage: 20,
        lastModifiedAt: '2026-12-15T00:00:00.000Z',
      },
    ];

    const report = auditFeatureFlagsForCleanup(
      flags,
      ['old_full_rollout', 'dead_experiment', 'active_beta'],
      { maxStaleDays: 90, referenceDate: refDate }
    );

    expect(report.totalFlags).toBe(4);
    expect(report.activeCount).toBe(1);
    expect(report.cleanupCandidates).toHaveLength(3);

    expect(report.cleanupCandidates[0].key).toBe('old_full_rollout');
    expect(report.cleanupCandidates[0].reasons).toContain('fully_rolled_out');
    expect(report.cleanupCandidates[1].key).toBe('dead_experiment');
    expect(report.cleanupCandidates[1].reasons).toContain('stale_disabled');
    expect(report.cleanupCandidates[2].key).toBe('orphan_flag');
    expect(report.cleanupCandidates[2].reasons).toContain('unreferenced');
  });

  it('keeps plan-gated flags active even when enabled and older than maxStaleDays', () => {
    const report = auditFeatureFlagsForCleanup(
      [
        {
          key: 'pro_analytics',
          description: 'Paid tier gate',
          enabled: true,
          requiredPlan: 'pro',
          lastModifiedAt: '2025-01-01T00:00:00.000Z',
        },
      ],
      ['pro_analytics'],
      { maxStaleDays: 90, referenceDate: refDate }
    );

    expect(report.activeCount).toBe(1);
    expect(report.cleanupCandidates).toEqual([]);
  });
});
