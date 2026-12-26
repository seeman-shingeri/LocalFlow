import { describe, it, expect } from 'vitest';
import { buildMaintenanceDashboard } from '@/lib/maintenanceDashboard';

describe('Unified Maintenance Dashboard Aggregator (maintenanceDashboard)', () => {
  const baseHealthyInput = {
    health: {
      overallStatus: 'healthy' as const,
      timestamp: '2026-12-26T00:00:00.000Z',
      version: '1.0.0',
      uptimeSeconds: 3600,
      subsystems: {
        storage: { status: 'healthy' as const, latencyMs: 1 },
        network: { status: 'healthy' as const, latencyMs: 0 },
        database: { status: 'healthy' as const, latencyMs: 10 },
      },
    },
    performance: {
      generatedAt: '2026-12-26T00:00:00.000Z',
      healthScore: 98,
      status: 'optimal' as const,
      recommendations: [],
      summary: { poorVitalsCount: 0, slowComponentsCount: 0, slowQueriesCount: 0 },
      markdown: '',
    },
    resources: {
      capturedAt: '2026-12-26T00:00:00.000Z',
      storage: { usedBytes: 1024, quotaBytes: 5242880, usagePercent: 0.02, keyCount: 2, level: 'healthy' as const },
      memory: { supported: false, level: 'healthy' as const },
      overallLevel: 'healthy' as const,
    },
    securityHeaders: {
      score: 100,
      isHardened: true,
      findings: [],
      missingHeaders: [],
    },
    coverage: {
      totalModules: 10,
      testedModules: 10,
      untestedModules: [],
      moduleCoveragePercent: 100,
      belowThresholdModules: [],
      passedGate: true,
      markdown: '',
    },
    techDebt: {
      totalItems: 0,
      items: [],
      p0Count: 0,
      p1Count: 0,
      markdown: '',
    },
  };

  it('reports healthy status and zero alerts when all subsystems pass', () => {
    const snap = buildMaintenanceDashboard(baseHealthyInput);
    expect(snap.overallScore).toBe(100);
    expect(snap.status).toBe('healthy');
    expect(snap.alerts).toEqual([]);
    expect(snap.markdown).toContain('# LocalFlow AI — Maintenance Dashboard');
  });

  it('aggregates alerts and downgrades status when security, coverage, or P0 debt degrade', () => {
    const snap = buildMaintenanceDashboard({
      ...baseHealthyInput,
      health: { ...baseHealthyInput.health, overallStatus: 'degraded' },
      securityHeaders: { score: 40, isHardened: false, findings: [], missingHeaders: ['CSP'] },
      coverage: { ...baseHealthyInput.coverage, moduleCoveragePercent: 60, passedGate: false },
      techDebt: { totalItems: 2, items: [], p0Count: 2, p1Count: 0, markdown: '' },
    });

    expect(snap.status).not.toBe('healthy');
    expect(snap.openP0DebtCount).toBe(2);
    expect(snap.alerts).toHaveLength(4);
    expect(snap.markdown).toContain('2 P0 critical technical debt item(s) open.');
  });
});
