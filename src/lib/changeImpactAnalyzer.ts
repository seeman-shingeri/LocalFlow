/**
 * LocalFlow AI — Change Impact Analyzer
 *
 * Evaluates modified files against a module dependency graph and architectural
 * risk rules to determine transitive blast radius, risk level, and targeted test files.
 */

export type ImpactRiskLevel = 'critical' | 'high' | 'medium' | 'low';

export interface ChangeImpactReport {
  changedFiles: string[];
  directlyImpacted: string[];
  transitivelyImpacted: string[];
  recommendedTests: string[];
  riskLevel: ImpactRiskLevel;
  riskReasons: string[];
}

const CRITICAL_PATTERNS = [
  /supabase\/schema\.sql$/i,
  /src\/services\/(payment|invoice|auth)/i,
  /src\/lib\/(rlsAudit|secureError|piiMasker|idempotencyGuard)/i,
  /package\.json$/i,
];

const HIGH_RISK_PATTERNS = [
  /src\/services\//i,
  /src\/contexts\//i,
  /src\/App\.tsx$/i,
  /vite\.config\.ts$/i,
];

/**
 * Normalizes file paths to forward slashes for cross-platform consistency.
 */
function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

/**
 * Computes transitive dependents (reverse dependencies) using BFS.
 * `dependencyGraph` maps a module -> array of modules it imports.
 */
export function findTransitiveDependents(
  changedFiles: string[],
  dependencyGraph: Record<string, string[]>
): string[] {
  const normalizedChanged = changedFiles.map(normalizePath);
  const reverseGraph = new Map<string, Set<string>>();

  for (const [importer, importedList] of Object.entries(dependencyGraph)) {
    const normImporter = normalizePath(importer);
    for (const imported of importedList) {
      const normImported = normalizePath(imported);
      if (!reverseGraph.has(normImported)) {
        reverseGraph.set(normImported, new Set());
      }
      reverseGraph.get(normImported)!.add(normImporter);
    }
  }

  const visited = new Set<string>(normalizedChanged);
  const queue: string[] = [...normalizedChanged];
  const dependents: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const consumers = reverseGraph.get(current);
    if (!consumers) continue;

    for (const consumer of consumers) {
      if (!visited.has(consumer)) {
        visited.add(consumer);
        dependents.push(consumer);
        queue.push(consumer);
      }
    }
  }

  return dependents.sort();
}

/**
 * Analyzes changed files to produce a structured ChangeImpactReport.
 */
export function analyzeChangeImpact(
  changedFiles: string[],
  dependencyGraph: Record<string, string[]> = {}
): ChangeImpactReport {
  const normalizedChanged = Array.from(new Set(changedFiles.map(normalizePath).filter(Boolean)));
  const transitivelyImpacted = findTransitiveDependents(normalizedChanged, dependencyGraph);
  const allImpacted = Array.from(new Set([...normalizedChanged, ...transitivelyImpacted]));

  const recommendedTests = new Set<string>();
  const riskReasons: string[] = [];
  let riskLevel: ImpactRiskLevel = 'low';

  const escalateRisk = (target: ImpactRiskLevel, reason: string) => {
    const rank: Record<ImpactRiskLevel, number> = { low: 0, medium: 1, high: 2, critical: 3 };
    if (rank[target] > rank[riskLevel]) {
      riskLevel = target;
    }
    if (!riskReasons.includes(reason)) {
      riskReasons.push(reason);
    }
  };

  for (const file of allImpacted) {
    // Map src/lib/foo.ts or src/hooks/foo.ts -> src/test/foo.test.ts
    const libMatch = file.match(/^src\/(?:lib|hooks)\/([^/]+)\.(ts|tsx)$/);
    if (libMatch) {
      recommendedTests.add(`src/test/${libMatch[1]}.test.ts`);
    }

    if (/^src\/services\//.test(file)) {
      recommendedTests.add('src/test/serviceIntegration.test.ts');
      recommendedTests.add('src/test/enterpriseRegression.test.ts');
    }

    if (/^src\/test\/.+\.test\.(ts|tsx)$/.test(file)) {
      recommendedTests.add(file);
    }

    if (CRITICAL_PATTERNS.some((pattern) => pattern.test(file))) {
      escalateRisk('critical', `Critical security/financial/schema module impacted: ${file}`);
    } else if (HIGH_RISK_PATTERNS.some((pattern) => pattern.test(file))) {
      escalateRisk('high', `Core service or routing module impacted: ${file}`);
    } else if (/^src\/components\//.test(file) || /^src\/pages\//.test(file)) {
      escalateRisk('medium', `UI component or page modified: ${file}`);
    }
  }

  return {
    changedFiles: normalizedChanged,
    directlyImpacted: normalizedChanged,
    transitivelyImpacted,
    recommendedTests: Array.from(recommendedTests).sort(),
    riskLevel,
    riskReasons,
  };
}
