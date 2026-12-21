/**
 * LocalFlow AI — Structured Performance Report Generator
 *
 * Aggregates Core Web Vitals, slow React component timings, and slow database
 * query statistics into a unified health score, recommendations, and Markdown report.
 */

import type { WebVitalSummary } from './webVitalsMonitor';
import type { ComponentPerfSummary } from './slowComponentDetector';
import type { QueryStats } from './queryPerfMonitor';

export interface PerformanceReportInput {
  webVitals: WebVitalSummary[];
  slowComponents: ComponentPerfSummary[];
  slowQueries: QueryStats[];
}

export interface StructuredPerformanceReport {
  generatedAt: string;
  healthScore: number; // 0 to 100
  status: 'optimal' | 'degraded' | 'critical';
  recommendations: string[];
  summary: {
    poorVitalsCount: number;
    slowComponentsCount: number;
    slowQueriesCount: number;
  };
  markdown: string;
}

/**
 * Generates a unified performance report from collected telemetry summaries.
 */
export function generatePerformanceReport(
  input: PerformanceReportInput
): StructuredPerformanceReport {
  const { webVitals, slowComponents, slowQueries } = input;
  const recommendations: string[] = [];

  const poorVitals = webVitals.filter((v) => v.rating === 'poor');
  const needsImprovementVitals = webVitals.filter((v) => v.rating === 'needs-improvement');

  let score = 100;
  score -= poorVitals.length * 20;
  score -= needsImprovementVitals.length * 8;
  score -= Math.min(30, slowComponents.length * 6);
  score -= Math.min(30, slowQueries.length * 8);
  const healthScore = Math.max(0, Math.min(100, score));

  const status: StructuredPerformanceReport['status'] =
    healthScore >= 85 ? 'optimal' : healthScore >= 60 ? 'degraded' : 'critical';

  for (const v of poorVitals) {
    recommendations.push(
      `Improve ${v.name} (P75=${v.p75Value}, rating: poor). Investigate largest assets or blocking work.`
    );
  }
  for (const c of slowComponents) {
    recommendations.push(
      `Optimize React component "${c.componentId}" (max=${c.maxDurationMs}ms, slow renders=${c.slowRenderCount}). Consider memoization.`
    );
  }
  for (const q of slowQueries) {
    recommendations.push(
      `Optimize query "${q.queryKey}" (avg=${q.avgDurationMs}ms, slow count=${q.slowQueryCount}). Check indexes or caching.`
    );
  }

  const lines: string[] = [
    '# LocalFlow AI — Structured Performance Report',
    '',
    `- **Health Score**: ${healthScore} / 100 (\`${status}\`)`,
    `- **Poor Web Vitals**: ${poorVitals.length}`,
    `- **Slow Components (>16ms)**: ${slowComponents.length}`,
    `- **Slow DB Queries**: ${slowQueries.length}`,
    '',
  ];

  if (recommendations.length > 0) {
    lines.push('## Recommendations', ...recommendations.map((r) => `- ${r}`), '');
  } else {
    lines.push('## Recommendations', '- All tracked metrics are within healthy performance budgets.', '');
  }

  return {
    generatedAt: new Date().toISOString(),
    healthScore,
    status,
    recommendations,
    summary: {
      poorVitalsCount: poorVitals.length,
      slowComponentsCount: slowComponents.length,
      slowQueriesCount: slowQueries.length,
    },
    markdown: lines.join('\n').trim(),
  };
}
