import { describe, it, expect } from 'vitest';
import { generatePerformanceReport } from '@/lib/performanceReportGenerator';

describe('Structured Performance Report Generator (performanceReportGenerator)', () => {
  it('scores 100 and marks optimal when all metrics meet performance budgets', () => {
    const report = generatePerformanceReport({
      webVitals: [
        { name: 'LCP', sampleCount: 4, latestValue: 1800, p75Value: 1800, rating: 'good' },
      ],
      slowComponents: [],
      slowQueries: [],
    });

    expect(report.healthScore).toBe(100);
    expect(report.status).toBe('optimal');
    expect(report.recommendations).toEqual([]);
    expect(report.markdown).toContain('100 / 100');
  });

  it('deducts points and emits actionable recommendations for poor vitals, slow components, and slow queries', () => {
    const report = generatePerformanceReport({
      webVitals: [
        { name: 'LCP', sampleCount: 3, latestValue: 4600, p75Value: 4500, rating: 'poor' },
        { name: 'CLS', sampleCount: 3, latestValue: 0.15, p75Value: 0.15, rating: 'needs-improvement' },
      ],
      slowComponents: [
        {
          componentId: 'RevenueChart',
          renderCount: 5,
          slowRenderCount: 2,
          avgDurationMs: 28,
          maxDurationMs: 52,
          updateCount: 4,
          lastRenderedAt: Date.now(),
        },
      ],
      slowQueries: [
        {
          queryKey: 'invoices.getAll',
          executionCount: 10,
          totalDurationMs: 4200,
          avgDurationMs: 420,
          minDurationMs: 200,
          maxDurationMs: 850,
          slowQueryCount: 3,
          lastExecutedAt: Date.now(),
        },
      ],
    });

    expect(report.healthScore).toBe(58);
    expect(report.status).toBe('critical');
    expect(report.recommendations).toHaveLength(3);
    expect(report.markdown).toContain('RevenueChart');
    expect(report.markdown).toContain('invoices.getAll');
  });
});
