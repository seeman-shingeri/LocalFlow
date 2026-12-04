import { describe, it, expect, beforeEach } from 'vitest';
import {
  BugReproTracker,
  formatBugReportMarkdown,
} from '@/lib/bugReproGenerator';

describe('Automatic Bug Reproduction Reports (bugReproGenerator)', () => {
  let tracker: BugReproTracker;

  beforeEach(() => {
    tracker = new BugReproTracker(3);
  });

  it('records breadcrumbs and enforces maximum ring buffer size', () => {
    tracker.recordBreadcrumb('navigation', 'Opened /customers');
    tracker.recordBreadcrumb('click', 'Clicked Add Customer');
    tracker.recordBreadcrumb('api', 'POST /customers');
    tracker.recordBreadcrumb('error', 'Failed with 500');

    const crumbs = tracker.getBreadcrumbs();
    expect(crumbs).toHaveLength(3);
    expect(crumbs[0].message).toBe('Clicked Add Customer');
    expect(crumbs[2].message).toBe('Failed with 500');
  });

  it('sanitizes PII from state snapshots and breadcrumb payloads', () => {
    tracker.recordBreadcrumb('state', 'Updated customer form', {
      email: 'priya@example.com',
      apiKey: 'secret-api-key-1234',
    });

    const report = tracker.generateReport({
      error: new TypeError('Cannot read properties of null'),
      environment: {
        route: '/invoices/new',
        appVersion: '1.0.0',
        workspaceId: 'ws-1',
      },
      stateSnapshot: {
        customerPhone: '+919876543210',
        password: 'MyPassword123',
        totalAmount: 15000,
      },
      severity: 'critical',
    });

    expect(report.reportId).toMatch(/^BUG-/);
    expect(report.breadcrumbs[0].data?.apiKey).toBe('[REDACTED]');
    expect(report.sanitizedState.password).toBe('[REDACTED]');
    expect(report.sanitizedState.customerPhone).toBe('+91 **** ***3210');
    expect(report.sanitizedState.totalAmount).toBe(15000);
    expect(report.reproductionSteps).toHaveLength(2);
  });

  it('formats reproduction report into GitHub-ready Markdown', () => {
    tracker.recordBreadcrumb('navigation', 'Navigated to /dashboard');

    const report = tracker.generateReport({
      error: new Error('Unexpected null payload'),
      environment: { route: '/dashboard', appVersion: '1.0.0' },
    });

    const md = formatBugReportMarkdown(report);
    expect(md).toContain(`# Bug Reproduction Report: ${report.reportId}`);
    expect(md).toContain('Unexpected null payload');
    expect(md).toContain('## Steps to Reproduce');
    expect(md).toContain('1. [NAVIGATION] Navigated to /dashboard');
  });
});
