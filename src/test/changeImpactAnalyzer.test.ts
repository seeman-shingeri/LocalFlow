import { describe, it, expect } from 'vitest';
import {
  findTransitiveDependents,
  analyzeChangeImpact,
} from '@/lib/changeImpactAnalyzer';

describe('Change Impact Analyzer (changeImpactAnalyzer)', () => {
  const sampleGraph: Record<string, string[]> = {
    'src/services/invoiceService.ts': ['src/lib/utils.ts', 'src/lib/localStorageDb.ts'],
    'src/services/paymentService.ts': ['src/services/invoiceService.ts', 'src/lib/idempotencyGuard.ts'],
    'src/pages/InvoicesPage.tsx': ['src/services/invoiceService.ts', 'src/services/paymentService.ts'],
    'src/pages/DashboardPage.tsx': ['src/services/analyticsService.ts'],
  };

  it('computes transitive dependents via reverse dependency BFS', () => {
    const impacted = findTransitiveDependents(['src/lib/utils.ts'], sampleGraph);

    expect(impacted).toEqual([
      'src/pages/InvoicesPage.tsx',
      'src/services/invoiceService.ts',
      'src/services/paymentService.ts',
    ]);
  });

  it('escalates risk to critical when financial or security modules are transitively impacted', () => {
    const report = analyzeChangeImpact(['src/lib/utils.ts'], sampleGraph);

    expect(report.riskLevel).toBe('critical');
    expect(report.recommendedTests).toContain('src/test/utils.test.ts');
    expect(report.recommendedTests).toContain('src/test/serviceIntegration.test.ts');
    expect(report.recommendedTests).toContain('src/test/enterpriseRegression.test.ts');
    expect(report.riskReasons.some((r) => r.includes('paymentService.ts'))).toBe(true);
  });

  it('assigns low risk for isolated documentation or test-only changes', () => {
    const report = analyzeChangeImpact(['README.md', 'src/test/currencyFormatter.test.ts'], sampleGraph);

    expect(report.riskLevel).toBe('low');
    expect(report.transitivelyImpacted).toEqual([]);
    expect(report.recommendedTests).toEqual(['src/test/currencyFormatter.test.ts']);
  });

  it('normalizes Windows backslash paths consistently', () => {
    const report = analyzeChangeImpact(['src\\lib\\piiMasker.ts'], {});

    expect(report.changedFiles).toEqual(['src/lib/piiMasker.ts']);
    expect(report.riskLevel).toBe('critical');
    expect(report.recommendedTests).toContain('src/test/piiMasker.test.ts');
  });
});
