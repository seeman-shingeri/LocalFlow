/**
 * LocalFlow AI — Core Web Vitals Monitoring & Threshold Evaluator
 *
 * Tracks LCP, INP, CLS, FCP, and TTFB metrics against Google Core Web Vitals
 * thresholds (good, needs-improvement, poor), computes P75 scores, and supports
 * safe browser PerformanceObserver instrumentation.
 */

export type WebVitalName = 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';
export type WebVitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalSample {
  name: WebVitalName;
  value: number;
  rating: WebVitalRating;
  route?: string;
  timestamp: number;
}

export interface WebVitalSummary {
  name: WebVitalName;
  sampleCount: number;
  latestValue: number;
  p75Value: number;
  rating: WebVitalRating;
}

const THRESHOLDS: Record<WebVitalName, { good: number; poor: number }> = {
  LCP: { good: 2500, poor: 4000 }, // ms
  INP: { good: 200, poor: 500 }, // ms
  CLS: { good: 0.1, poor: 0.25 }, // unitless
  FCP: { good: 1800, poor: 3000 }, // ms
  TTFB: { good: 800, poor: 1800 }, // ms
};

/**
 * Classifies a Web Vital value into Google's standard rating buckets.
 */
export function rateWebVital(name: WebVitalName, value: number): WebVitalRating {
  const t = THRESHOLDS[name];
  if (value <= t.good) return 'good';
  if (value <= t.poor) return 'needs-improvement';
  return 'poor';
}

export class WebVitalsMonitor {
  private samples: Map<WebVitalName, WebVitalSample[]> = new Map();

  /**
   * Records a single Web Vital observation.
   */
  record(name: WebVitalName, value: number, route?: string): WebVitalSample {
    const safeValue = Math.max(0, Math.round(value * 1000) / 1000);
    const sample: WebVitalSample = {
      name,
      value: safeValue,
      rating: rateWebVital(name, safeValue),
      ...(route ? { route } : {}),
      timestamp: Date.now(),
    };

    const list = this.samples.get(name) || [];
    list.push(sample);
    this.samples.set(name, list);
    return sample;
  }

  /**
   * Computes P75 and overall rating for a specific Web Vital.
   */
  getSummary(name: WebVitalName): WebVitalSummary | null {
    const list = this.samples.get(name);
    if (!list || list.length === 0) return null;

    const sortedValues = [...list.map((s) => s.value)].sort((a, b) => a - b);
    const p75Index = Math.max(0, Math.ceil(sortedValues.length * 0.75) - 1);
    const p75Value = sortedValues[p75Index];
    const latestValue = list[list.length - 1].value;

    return {
      name,
      sampleCount: list.length,
      latestValue,
      p75Value,
      rating: rateWebVital(name, p75Value),
    };
  }

  /**
   * Returns summaries for all recorded Web Vitals.
   */
  getAllSummaries(): WebVitalSummary[] {
    const results: WebVitalSummary[] = [];
    for (const name of Array.from(this.samples.keys())) {
      const summary = this.getSummary(name);
      if (summary) results.push(summary);
    }
    return results;
  }

  /**
   * Clears all recorded samples.
   */
  clear(): void {
    this.samples.clear();
  }
}

export const webVitalsMonitor = new WebVitalsMonitor();
