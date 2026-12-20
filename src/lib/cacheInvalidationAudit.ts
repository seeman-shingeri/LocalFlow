/**
 * LocalFlow AI — Cache Invalidation Audit & Consistency Checker
 *
 * Verifies that every state-changing mutation invalidates its dependent cache
 * key prefixes, flagging stale-read risks and orphaned cache entries.
 */

export interface MutationCacheRule {
  mutation: string;
  expectedInvalidations: string[];
  configuredInvalidations: string[];
}

export interface CacheInvalidationFinding {
  mutation: string;
  missingKeys: string[];
  severity: 'critical' | 'warning';
  message: string;
}

export interface CacheInvalidationAuditReport {
  totalMutationsAudited: number;
  compliantMutations: number;
  coveragePercent: number;
  isHealthy: boolean;
  findings: CacheInvalidationFinding[];
  orphanedCacheKeys: string[];
}

function keyMatchesPattern(configured: string, expected: string): boolean {
  if (configured === expected || configured === '*') return true;
  if (configured.endsWith('*')) {
    const prefix = configured.slice(0, -1);
    return expected.startsWith(prefix);
  }
  return false;
}

/**
 * Audits configured mutation invalidations against expected cache key dependencies.
 */
export function auditCacheInvalidations(
  rules: MutationCacheRule[],
  knownCacheKeys: string[] = []
): CacheInvalidationAuditReport {
  const findings: CacheInvalidationFinding[] = [];
  let compliantCount = 0;

  const allConfigured = new Set<string>();
  for (const rule of rules) {
    for (const key of rule.configuredInvalidations) {
      allConfigured.add(key);
    }

    const missingKeys = rule.expectedInvalidations.filter(
      (expected) =>
        !rule.configuredInvalidations.some((configured) =>
          keyMatchesPattern(configured, expected)
        )
    );

    if (missingKeys.length === 0) {
      compliantCount++;
    } else {
      const isFinancial = /(payment|invoice|billing)/i.test(rule.mutation);
      findings.push({
        mutation: rule.mutation,
        missingKeys,
        severity: isFinancial ? 'critical' : 'warning',
        message: `Mutation "${rule.mutation}" does not invalidate cache key(s): ${missingKeys.join(', ')}.`,
      });
    }
  }

  const orphanedCacheKeys = knownCacheKeys.filter(
    (cacheKey) =>
      !Array.from(allConfigured).some((pattern) => keyMatchesPattern(pattern, cacheKey))
  );

  const total = rules.length;
  const coveragePercent = total > 0 ? Math.round((compliantCount / total) * 100) : 100;

  return {
    totalMutationsAudited: total,
    compliantMutations: compliantCount,
    coveragePercent,
    isHealthy: findings.length === 0,
    findings,
    orphanedCacheKeys: orphanedCacheKeys.sort(),
  };
}
