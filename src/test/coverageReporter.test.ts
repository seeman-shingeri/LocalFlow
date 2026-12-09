import { describe, it, expect } from 'vitest';
import {
  mapModulesToTests,
  generateCoverageReport,
} from '@/lib/coverageReporter';

describe('Test Coverage Reporting & Threshold Auditor (coverageReporter)', () => {
  it('maps source modules to existing unit test files accurately', () => {
    const mapped = mapModulesToTests(
      ['src/lib/phoneUtils.ts', 'src/lib/untestedHelper.ts'],
      ['src/test/phoneUtils.test.ts']
    );

    expect(mapped).toEqual([
      { modulePath: 'src/lib/phoneUtils.ts', hasUnitTest: true },
      { modulePath: 'src/lib/untestedHelper.ts', hasUnitTest: false },
    ]);
  });

  it('passes quality gate when all modules have tests and meet thresholds', () => {
    const report = generateCoverageReport([
      {
        modulePath: 'src/lib/phoneUtils.ts',
        hasUnitTest: true,
        metrics: { statements: 95, branches: 90, functions: 100, lines: 95 },
      },
      {
        modulePath: 'src/lib/rlsAudit.ts',
        hasUnitTest: true,
        metrics: { statements: 88, branches: 80, functions: 85, lines: 88 },
      },
    ]);

    expect(report.passedGate).toBe(true);
    expect(report.moduleCoveragePercent).toBe(100);
    expect(report.untestedModules).toEqual([]);
    expect(report.belowThresholdModules).toEqual([]);
    expect(report.markdown).toContain('**Status**: PASSED');
  });

  it('flags untested modules and metrics below threshold in Markdown report', () => {
    const report = generateCoverageReport([
      {
        modulePath: 'src/lib/newUtil.ts',
        hasUnitTest: false,
      },
      {
        modulePath: 'src/lib/partialUtil.ts',
        hasUnitTest: true,
        metrics: { statements: 65, branches: 50, functions: 90, lines: 70 },
      },
    ]);

    expect(report.passedGate).toBe(false);
    expect(report.untestedModules).toEqual(['src/lib/newUtil.ts']);
    expect(report.belowThresholdModules).toHaveLength(1);
    expect(report.belowThresholdModules[0].failingMetrics).toEqual([
      'statements (65% < 80%)',
      'branches (50% < 75%)',
      'lines (70% < 80%)',
    ]);
    expect(report.markdown).toContain('**Status**: FAILED');
    expect(report.markdown).toContain('## Untested Modules');
    expect(report.markdown).toContain('## Modules Below Coverage Thresholds');
  });
});
