/**
 * LocalFlow AI — Unified Maintenance Dashboard Aggregator
 *
 * Consolidates subsystem health, performance score, resource pressure,
 * security headers, test coverage, and P0 tech debt into a single snapshot
 * with an overall maintenance index and Markdown dashboard summary.
 */

import type { HealthCheckReport } from './healthChecker';
import type { StructuredPerformanceReport } from './performanceReportGenerator';
import type { ResourceSnapshot } from './resourceUsageMonitor';
import type { SecurityHeadersAuditReport } from './securityHeadersAudit';
import type { CoverageAuditReport } from './coverageReporter';
import type { TechDebtReport } from './techDebtPrioritizer';

export interface MaintenanceDashboardInput {
  health: HealthCheckReport;
  performance: StructuredPerformanceReport;
  resources: ResourceSnapshot;
  securityHeaders: SecurityHeadersAuditReport;
  coverage: CoverageAuditReport;
  techDebt: TechDebtReport;
}

export interface MaintenanceDashboardSnapshot {
  generatedAt: string;
  overallScore: number; // 0 to 100
  status: 'healthy' | 'attention' | 'critical';
  openP0DebtCount: number;
  alerts: string[];
  markdown: string;
}

/**
 * Builds a unified Maintenance Dashboard snapshot from domain audit reports.
 */
export function buildMaintenanceDashboard(
  input: MaintenanceDashboardInput
): MaintenanceDashboardSnapshot {
  const { health, performance, resources, securityHeaders, coverage, techDebt } = input;
  const alerts: string[] = [];

  if (health.overallStatus !== 'healthy') {
    alerts.push(`System health is "${health.overallStatus}".`);
  }
  if (performance.status !== 'optimal') {
    alerts.push(`Performance status is "${performance.status}" (${performance.healthScore}/100).`);
  }
  if (resources.overallLevel !== 'healthy') {
    alerts.push(`Resource pressure is "${resources.overallLevel}".`);
  }
  if (!securityHeaders.isHardened) {
    alerts.push(`Security headers score is ${securityHeaders.score}/100 (not hardened).`);
  }
  if (!coverage.passedGate) {
    alerts.push(`Test coverage gate failed (${coverage.moduleCoveragePercent}% modules tested).`);
  }
  if (techDebt.p0Count > 0) {
    alerts.push(`${techDebt.p0Count} P0 critical technical debt item(s) open.`);
  }

  const healthNumeric =
    health.overallStatus === 'healthy' ? 100 : health.overallStatus === 'degraded' ? 60 : 20;
  const resourceNumeric =
    resources.overallLevel === 'healthy' ? 100 : resources.overallLevel === 'warning' ? 65 : 25;

  const weightedScore =
    healthNumeric * 0.25 +
    performance.healthScore * 0.2 +
    resourceNumeric * 0.1 +
    securityHeaders.score * 0.25 +
    coverage.moduleCoveragePercent * 0.2;

  const overallScore = Math.max(
    0,
    Math.min(100, Math.round(weightedScore - techDebt.p0Count * 5))
  );

  const status: MaintenanceDashboardSnapshot['status'] =
    overallScore >= 85 && health.overallStatus !== 'unhealthy'
      ? 'healthy'
      : overallScore >= 60
        ? 'attention'
        : 'critical';

  const lines: string[] = [
    '# LocalFlow AI — Maintenance Dashboard',
    '',
    `- **Overall Maintenance Score**: ${overallScore} / 100 (\`${status}\`)`,
    `- **System Health**: \`${health.overallStatus}\``,
    `- **Performance**: ${performance.healthScore} / 100 (\`${performance.status}\`)`,
    `- **Resources**: \`${resources.overallLevel}\``,
    `- **Security Headers**: ${securityHeaders.score} / 100`,
    `- **Test Coverage**: ${coverage.moduleCoveragePercent}% (${coverage.passedGate ? 'PASSED' : 'FAILED'})`,
    `- **Open P0 Tech Debt**: ${techDebt.p0Count}`,
    '',
    '## Active Alerts',
    ...(alerts.length > 0 ? alerts.map((a) => `- ${a}`) : ['- No active maintenance alerts.']),
  ];

  return {
    generatedAt: new Date().toISOString(),
    overallScore,
    status,
    openP0DebtCount: techDebt.p0Count,
    alerts,
    markdown: lines.join('\n'),
  };
}
