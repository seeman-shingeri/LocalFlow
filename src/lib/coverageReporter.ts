/**
 * LocalFlow AI — Test Coverage Reporting & Threshold Auditor
 *
 * Audits module-to-test coverage mapping and evaluates statement/branch/function/line
 * coverage metrics against configurable quality gates, outputting Markdown reports.
 */

export interface CoverageMetrics {
  statements: number;
  branches: number;
  functions: number;
  lines: number;
}

export interface ModuleCoverageEntry {
  modulePath: string;
  hasUnitTest: boolean;
  metrics?: CoverageMetrics;
}

export interface CoverageThresholds {
  statements: number;
  branches: number;
  functions: number;
  lines: number;
}

export interface CoverageAuditReport {
  totalModules: number;
  testedModules: number;
  untestedModules: string[];
  moduleCoveragePercent: number;
  belowThresholdModules: Array<{
    modulePath: string;
    failingMetrics: string[];
  }>;
  passedGate: boolean;
  markdown: string;
}

export const DEFAULT_COVERAGE_THRESHOLDS: CoverageThresholds = {
  statements: 80,
  branches: 75,
  functions: 80,
  lines: 80,
};

/**
 * Matches source modules (`src/lib/*`, `src/hooks/*`) against existing test file paths.
 */
export function mapModulesToTests(
  sourceFiles: string[],
  testFiles: string[]
): ModuleCoverageEntry[] {
  const normalizedTests = new Set(
    testFiles.map((t) =>
      t
        .replace(/\\/g, '/')
        .replace(/^src\/test\//, '')
        .replace(/\.test\.(ts|tsx)$/, '')
        .toLowerCase()
    )
  );

  return sourceFiles
    .map((src) => src.replace(/\\/g, '/').trim())
    .filter(Boolean)
    .map((modulePath) => {
      const baseName =
        modulePath
          .split('/')
          .pop()
          ?.replace(/\.(ts|tsx)$/, '')
          .toLowerCase() || '';

      return {
        modulePath,
        hasUnitTest: normalizedTests.has(baseName),
      };
    });
}

/**
 * Evaluates module coverage entries against thresholds and generates a Markdown report.
 */
export function generateCoverageReport(
  entries: ModuleCoverageEntry[],
  thresholds: CoverageThresholds = DEFAULT_COVERAGE_THRESHOLDS
): CoverageAuditReport {
  const untestedModules: string[] = [];
  const belowThresholdModules: CoverageAuditReport['belowThresholdModules'] = [];

  let testedCount = 0;

  for (const entry of entries) {
    if (entry.hasUnitTest) {
      testedCount++;
    } else {
      untestedModules.push(entry.modulePath);
    }

    if (entry.metrics) {
      const failing: string[] = [];
      if (entry.metrics.statements < thresholds.statements) {
        failing.push(`statements (${entry.metrics.statements}% < ${thresholds.statements}%)`);
      }
      if (entry.metrics.branches < thresholds.branches) {
        failing.push(`branches (${entry.metrics.branches}% < ${thresholds.branches}%)`);
      }
      if (entry.metrics.functions < thresholds.functions) {
        failing.push(`functions (${entry.metrics.functions}% < ${thresholds.functions}%)`);
      }
      if (entry.metrics.lines < thresholds.lines) {
        failing.push(`lines (${entry.metrics.lines}% < ${thresholds.lines}%)`);
      }

      if (failing.length > 0) {
        belowThresholdModules.push({
          modulePath: entry.modulePath,
          failingMetrics: failing,
        });
      }
    }
  }

  const totalModules = entries.length;
  const moduleCoveragePercent =
    totalModules > 0 ? Math.round((testedCount / totalModules) * 100) : 100;
  const passedGate = untestedModules.length === 0 && belowThresholdModules.length === 0;

  const lines: string[] = [
    '# Test Coverage Report',
    '',
    `- **Status**: ${passedGate ? 'PASSED' : 'FAILED'}`,
    `- **Modules With Unit Tests**: ${testedCount} / ${totalModules} (${moduleCoveragePercent}%)`,
    `- **Thresholds**: Statements >= ${thresholds.statements}%, Branches >= ${thresholds.branches}%, Functions >= ${thresholds.functions}%, Lines >= ${thresholds.lines}%`,
    '',
  ];

  if (untestedModules.length > 0) {
    lines.push('## Untested Modules', ...untestedModules.map((m) => `- \`${m}\``), '');
  }

  if (belowThresholdModules.length > 0) {
    lines.push('## Modules Below Coverage Thresholds');
    for (const item of belowThresholdModules) {
      lines.push(`- \`${item.modulePath}\`: ${item.failingMetrics.join(', ')}`);
    }
    lines.push('');
  }

  return {
    totalModules,
    testedModules: testedCount,
    untestedModules: untestedModules.sort(),
    moduleCoveragePercent,
    belowThresholdModules,
    passedGate,
    markdown: lines.join('\n').trim(),
  };
}
