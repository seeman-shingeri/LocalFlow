/**
 * LocalFlow AI — Automatic Test Selection Engine
 *
 * Selects the minimal, highest-signal set of Vitest test files to execute
 * based on changed files, transitive impact analysis, and existing test inventory.
 */

import { analyzeChangeImpact, ImpactRiskLevel } from './changeImpactAnalyzer';

export interface TestSelectionPlan {
  changedFiles: string[];
  selectedTests: string[];
  runFullSuite: boolean;
  riskLevel: ImpactRiskLevel;
  reason: string;
  vitestCommand: string;
  estimatedSavingsPercent: number;
}

const FULL_SUITE_TRIGGERS = [
  /^package\.json$/i,
  /^tsconfig\.json$/i,
  /^vite\.config\.ts$/i,
  /^supabase\/schema\.sql$/i,
  /^src\/types\/database\.ts$/i,
  /^src\/lib\/localStorageDb\.ts$/i,
];

/**
 * Selects targeted test files for a set of changed files, optionally filtering
 * against the repository's known `availableTestFiles` list.
 */
export function selectTestsForChanges(
  changedFiles: string[],
  options: {
    dependencyGraph?: Record<string, string[]>;
    availableTestFiles?: string[];
    alwaysIncludeRegressionOnCritical?: boolean;
  } = {}
): TestSelectionPlan {
  const {
    dependencyGraph = {},
    availableTestFiles,
    alwaysIncludeRegressionOnCritical = true,
  } = options;

  const impact = analyzeChangeImpact(changedFiles, dependencyGraph);

  // Check if any global configuration or core schema file changed
  const triggeredFullSuite = impact.changedFiles.some((file) =>
    FULL_SUITE_TRIGGERS.some((pattern) => pattern.test(file))
  );

  if (triggeredFullSuite) {
    return {
      changedFiles: impact.changedFiles,
      selectedTests: availableTestFiles ? [...availableTestFiles].sort() : ['ALL'],
      runFullSuite: true,
      riskLevel: impact.riskLevel,
      reason: 'Core configuration, database schema, or shared storage layer modified.',
      vitestCommand: 'npm test -- --run',
      estimatedSavingsPercent: 0,
    };
  }

  const candidateSet = new Set<string>(impact.recommendedTests);

  // If critical risk and flag enabled, ensure enterprise regression & rlsAudit are included
  if (impact.riskLevel === 'critical' && alwaysIncludeRegressionOnCritical) {
    candidateSet.add('src/test/enterpriseRegression.test.ts');
  }

  // Filter against known test files if provided
  let selectedTests = Array.from(candidateSet).sort();
  if (availableTestFiles && availableTestFiles.length > 0) {
    const availableSet = new Set(availableTestFiles.map((f) => f.replace(/\\/g, '/')));
    selectedTests = selectedTests.filter((t) => availableSet.has(t));
  }

  const totalTests = availableTestFiles?.length || 0;
  const estimatedSavingsPercent =
    totalTests > 0 && selectedTests.length < totalTests
      ? Math.round(((totalTests - selectedTests.length) / totalTests) * 100)
      : 0;

  const vitestCommand =
    selectedTests.length > 0
      ? `npx vitest run ${selectedTests.join(' ')}`
      : 'echo "No matching tests required"';

  return {
    changedFiles: impact.changedFiles,
    selectedTests,
    runFullSuite: false,
    riskLevel: impact.riskLevel,
    reason:
      selectedTests.length > 0
        ? `Selected ${selectedTests.length} targeted test file(s) based on ${impact.changedFiles.length} changed file(s).`
        : 'No impacted test files identified for the changed paths.',
    vitestCommand,
    estimatedSavingsPercent,
  };
}
