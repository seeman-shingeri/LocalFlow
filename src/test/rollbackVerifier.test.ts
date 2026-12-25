import { describe, it, expect } from 'vitest';
import {
  evaluateRollbackPreflight,
  verifyPostRollbackHealth,
} from '@/lib/rollbackVerifier';

describe('Deployment Rollback Verification Engine (rollbackVerifier)', () => {
  it('approves rollback preflight when artifact exists and schema is backward compatible', () => {
    const preflight = evaluateRollbackPreflight({
      currentVersion: '1.2.0',
      targetVersion: '1.1.0',
      targetArtifactAvailable: true,
      schemaBackwardCompatible: true,
    });

    expect(preflight.safeToRollback).toBe(true);
    expect(preflight.blockers).toEqual([]);
  });

  it('blocks rollback when artifact is missing, versions match, or schema is incompatible', () => {
    const preflight = evaluateRollbackPreflight({
      currentVersion: '1.2.0',
      targetVersion: '1.2.0',
      targetArtifactAvailable: false,
      schemaBackwardCompatible: false,
      appliedDestructiveMigrations: ['drop_legacy_col.sql'],
    });

    expect(preflight.safeToRollback).toBe(false);
    expect(preflight.blockers).toHaveLength(3);
    expect(preflight.warnings).toHaveLength(1);
  });

  it('verifies post-rollback health and smoke test readiness', () => {
    const healthy = verifyPostRollbackHealth(
      '1.1.0',
      {
        overallStatus: 'healthy',
        timestamp: '2026-12-25T10:00:00.000Z',
        version: '1.1.0',
        uptimeSeconds: 120,
        subsystems: {
          storage: { status: 'healthy', latencyMs: 1 },
          network: { status: 'healthy', latencyMs: 0 },
          database: { status: 'healthy', latencyMs: 12 },
        },
      },
      {
        timestamp: '2026-12-25T10:00:00.000Z',
        totalChecks: 4,
        passedCount: 4,
        failedCount: 0,
        isReadyForTraffic: true,
        steps: [],
      }
    );

    expect(healthy.verified).toBe(true);
    expect(healthy.issues).toEqual([]);

    const degraded = verifyPostRollbackHealth(
      '1.1.0',
      {
        overallStatus: 'degraded',
        timestamp: '2026-12-25T10:00:00.000Z',
        version: '1.1.0',
        uptimeSeconds: 120,
        subsystems: {
          storage: { status: 'healthy', latencyMs: 1 },
          network: { status: 'healthy', latencyMs: 0 },
          database: { status: 'degraded', latencyMs: 500 },
        },
      },
      {
        timestamp: '2026-12-25T10:00:00.000Z',
        totalChecks: 4,
        passedCount: 3,
        failedCount: 1,
        isReadyForTraffic: false,
        steps: [],
      }
    );

    expect(degraded.verified).toBe(false);
    expect(degraded.issues).toHaveLength(2);
  });
});
