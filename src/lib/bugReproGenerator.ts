/**
 * LocalFlow AI — Automatic Bug Reproduction Report Generator
 *
 * Captures user action breadcrumbs, sanitized state snapshots, runtime environment
 * metadata, and stack traces to generate deterministic Markdown & JSON bug reports.
 */

import { sanitizeObjectPII } from './piiMasker';

export interface BreadcrumbEvent {
  timestamp: string;
  category: 'navigation' | 'click' | 'api' | 'state' | 'error';
  message: string;
  data?: Record<string, unknown>;
}

export interface BugEnvironmentContext {
  route: string;
  appVersion: string;
  userAgent?: string;
  viewport?: { width: number; height: number };
  workspaceId?: string;
}

export interface BugReproductionReport {
  reportId: string;
  generatedAt: string;
  title: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  error: {
    name: string;
    message: string;
    stack?: string;
  };
  environment: BugEnvironmentContext;
  breadcrumbs: BreadcrumbEvent[];
  sanitizedState: Record<string, unknown>;
  reproductionSteps: string[];
}

export class BugReproTracker {
  private breadcrumbs: BreadcrumbEvent[] = [];
  private maxBreadcrumbs: number;

  constructor(maxBreadcrumbs: number = 25) {
    this.maxBreadcrumbs = Math.max(1, maxBreadcrumbs);
  }

  /**
   * Records a sanitized user or system breadcrumb.
   */
  recordBreadcrumb(
    category: BreadcrumbEvent['category'],
    message: string,
    data?: Record<string, unknown>
  ): void {
    const entry: BreadcrumbEvent = {
      timestamp: new Date().toISOString(),
      category,
      message,
      ...(data ? { data: sanitizeObjectPII(data) } : {}),
    };

    this.breadcrumbs.push(entry);
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs.shift();
    }
  }

  /**
   * Returns a shallow copy of recorded breadcrumbs.
   */
  getBreadcrumbs(): BreadcrumbEvent[] {
    return [...this.breadcrumbs];
  }

  /**
   * Clears recorded breadcrumbs.
   */
  clear(): void {
    this.breadcrumbs = [];
  }

  /**
   * Generates a structured bug reproduction report from an error and context.
   */
  generateReport(options: {
    error: unknown;
    environment: BugEnvironmentContext;
    stateSnapshot?: Record<string, unknown>;
    severity?: BugReproductionReport['severity'];
  }): BugReproductionReport {
    const { error, environment, stateSnapshot = {}, severity = 'high' } = options;

    const errObj =
      error instanceof Error
        ? { name: error.name, message: error.message, stack: error.stack }
        : { name: 'UnknownError', message: String(error) };

    const reportId = `BUG-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .substring(2, 6)
      .toUpperCase()}`;

    const sanitizedState = sanitizeObjectPII(stateSnapshot);

    const reproductionSteps = this.breadcrumbs.map(
      (b, idx) => `${idx + 1}. [${b.category.toUpperCase()}] ${b.message}`
    );
    reproductionSteps.push(
      `${reproductionSteps.length + 1}. Observe error on route \`${environment.route}\`: ${errObj.name}: ${errObj.message}`
    );

    return {
      reportId,
      generatedAt: new Date().toISOString(),
      title: `[${severity.toUpperCase()}] ${errObj.name} on ${environment.route}`,
      severity,
      error: errObj,
      environment,
      breadcrumbs: this.getBreadcrumbs(),
      sanitizedState,
      reproductionSteps,
    };
  }
}

/**
 * Formats a BugReproductionReport into GitHub-ready Markdown.
 */
export function formatBugReportMarkdown(report: BugReproductionReport): string {
  const lines: string[] = [
    `# Bug Reproduction Report: ${report.reportId}`,
    '',
    `- **Title**: ${report.title}`,
    `- **Severity**: \`${report.severity}\``,
    `- **Generated At**: ${report.generatedAt}`,
    `- **Route**: \`${report.environment.route}\``,
    `- **App Version**: \`${report.environment.appVersion}\``,
    '',
    '## Error Details',
    '```',
    `${report.error.name}: ${report.error.message}`,
    report.error.stack ? report.error.stack : '(no stack trace available)',
    '```',
    '',
    '## Steps to Reproduce',
    ...report.reproductionSteps,
    '',
    '## Sanitized State Snapshot',
    '```json',
    JSON.stringify(report.sanitizedState, null, 2),
    '```',
  ];

  return lines.join('\n');
}

export const bugReproTracker = new BugReproTracker();
