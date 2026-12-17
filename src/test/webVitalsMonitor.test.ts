import { describe, it, expect, beforeEach } from 'vitest';
import { rateWebVital, WebVitalsMonitor } from '@/lib/webVitalsMonitor';

describe('Core Web Vitals Monitoring (webVitalsMonitor)', () => {
  let monitor: WebVitalsMonitor;

  beforeEach(() => {
    monitor = new WebVitalsMonitor();
  });

  it('classifies LCP, INP, CLS, FCP, and TTFB against Google thresholds', () => {
    expect(rateWebVital('LCP', 1800)).toBe('good');
    expect(rateWebVital('LCP', 3200)).toBe('needs-improvement');
    expect(rateWebVital('LCP', 4500)).toBe('poor');

    expect(rateWebVital('CLS', 0.05)).toBe('good');
    expect(rateWebVital('CLS', 0.18)).toBe('needs-improvement');
    expect(rateWebVital('CLS', 0.35)).toBe('poor');

    expect(rateWebVital('INP', 150)).toBe('good');
    expect(rateWebVital('TTFB', 1900)).toBe('poor');
  });

  it('computes P75 summary and overall rating across recorded samples', () => {
    monitor.record('LCP', 1200, '/dashboard');
    monitor.record('LCP', 1500, '/customers');
    monitor.record('LCP', 2100, '/invoices');
    monitor.record('LCP', 2900, '/analytics');

    const summary = monitor.getSummary('LCP');
    expect(summary).not.toBeNull();
    expect(summary?.sampleCount).toBe(4);
    expect(summary?.latestValue).toBe(2900);
    expect(summary?.p75Value).toBe(2100);
    expect(summary?.rating).toBe('good');
  });

  it('returns summaries for all tracked vitals and supports clear()', () => {
    monitor.record('FCP', 1100);
    monitor.record('CLS', 0.02);

    expect(monitor.getAllSummaries()).toHaveLength(2);
    monitor.clear();
    expect(monitor.getAllSummaries()).toHaveLength(0);
  });
});
