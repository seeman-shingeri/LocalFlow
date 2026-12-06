import { describe, it, expect } from 'vitest';
import { selectTestsForChanges } from '@/lib/testSelector';

describe('Automatic Test Selection Engine (testSelector)', () => {
  const availableTests = [
    'src/test/phoneUtils.test.ts',
    'src/test/bugReproGenerator.test.ts',
    'src/test/serviceIntegration.test.ts',
    'src/test/enterpriseRegression.test.ts',
    'src/test/rlsAudit.test.ts',
    'src/test/currencyFormatter.test.ts',
  ];

  it('selects only targeted test files for isolated utility edits and calculates savings', () => {
    const plan = selectTestsForChanges(['src/lib/phoneUtils.ts'], {
      availableTestFiles: availableTests,
    });

    expect(plan.runFullSuite).toBe(false);
    expect(plan.selectedTests).toEqual(['src/test/phoneUtils.test.ts']);
    expect(plan.vitestCommand).toBe('npx vitest run src/test/phoneUtils.test.ts');
    expect(plan.estimatedSavingsPercent).toBeGreaterThan(80);
  });

  it('forces full test suite when package.json or schema.sql is modified', () => {
    const plan = selectTestsForChanges(['supabase/schema.sql'], {
      availableTestFiles: availableTests,
    });

    expect(plan.runFullSuite).toBe(true);
    expect(plan.vitestCommand).toBe('npm test -- --run');
    expect(plan.selectedTests).toHaveLength(availableTests.length);
    expect(plan.estimatedSavingsPercent).toBe(0);
  });

  it('includes enterpriseRegression.test.ts automatically for critical security/financial changes', () => {
    const plan = selectTestsForChanges(['src/lib/rlsAudit.ts'], {
      availableTestFiles: availableTests,
    });

    expect(plan.riskLevel).toBe('critical');
    expect(plan.selectedTests).toContain('src/test/rlsAudit.test.ts');
    expect(plan.selectedTests).toContain('src/test/enterpriseRegression.test.ts');
  });

  it('returns empty selection and no-op command for non-code documentation edits', () => {
    const plan = selectTestsForChanges(['README.md'], {
      availableTestFiles: availableTests,
    });

    expect(plan.runFullSuite).toBe(false);
    expect(plan.selectedTests).toEqual([]);
    expect(plan.vitestCommand).toContain('No matching tests required');
  });
});
