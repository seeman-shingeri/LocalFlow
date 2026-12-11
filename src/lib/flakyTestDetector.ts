/**
 * LocalFlow AI — Flaky Test Detection & Quarantine Analyzer
 *
 * Analyzes multi-run Vitest execution histories to identify non-deterministic (flaky)
 * tests, compute transition-based flakiness scores, and recommend quarantine targets.
 */

export type TestStabilityStatus = 'stable_pass' | 'flaky' | 'consistently_failing';

export interface TestRunSample {
  testId: string;
  passed: boolean;
  durationMs: number;
  timestamp?: string;
}

export interface TestStabilityReport {
  testId: string;
  totalRuns: number;
  passCount: number;
  failCount: number;
  passRatePercent: number;
  flakinessScore: number; // 0 (deterministic) to 1 (alternates every run)
  status: TestStabilityStatus;
  shouldQuarantine: boolean;
  avgDurationMs: number;
}

export interface FlakySuiteSummary {
  totalTests: number;
  stableCount: number;
  flakyTests: TestStabilityReport[];
  failingTests: TestStabilityReport[];
  quarantineList: string[];
}

export class FlakyTestDetector {
  private history: Map<string, TestRunSample[]> = new Map();
  private quarantineFailRateThreshold: number;

  constructor(quarantineFailRateThreshold: number = 0.05) {
    this.quarantineFailRateThreshold = quarantineFailRateThreshold;
  }

  /**
   * Records a single test execution sample.
   */
  recordRun(sample: TestRunSample): void {
    const list = this.history.get(sample.testId) || [];
    list.push({
      ...sample,
      timestamp: sample.timestamp || new Date().toISOString(),
    });
    this.history.set(sample.testId, list);
  }

  /**
   * Bulk records multiple test execution samples.
   */
  recordBulk(samples: TestRunSample[]): void {
    for (const sample of samples) {
      this.recordRun(sample);
    }
  }

  /**
   * Evaluates stability metrics for a specific test ID.
   */
  evaluateTest(testId: string): TestStabilityReport | null {
    const samples = this.history.get(testId);
    if (!samples || samples.length === 0) return null;

    const totalRuns = samples.length;
    const passCount = samples.filter((s) => s.passed).length;
    const failCount = totalRuns - passCount;
    const passRatePercent = Math.round((passCount / totalRuns) * 10000) / 100;

    // Count pass <-> fail state transitions
    let transitions = 0;
    for (let i = 1; i < samples.length; i++) {
      if (samples[i].passed !== samples[i - 1].passed) {
        transitions++;
      }
    }

    const flakinessScore =
      totalRuns > 1 ? Math.round((transitions / (totalRuns - 1)) * 1000) / 1000 : 0;

    let status: TestStabilityStatus = 'stable_pass';
    if (passCount === 0) {
      status = 'consistently_failing';
    } else if (failCount > 0) {
      status = 'flaky';
    }

    const failRatio = failCount / totalRuns;
    const shouldQuarantine =
      status === 'flaky' && failRatio >= this.quarantineFailRateThreshold;

    const totalDuration = samples.reduce((sum, s) => sum + s.durationMs, 0);
    const avgDurationMs = Math.round((totalDuration / totalRuns) * 100) / 100;

    return {
      testId,
      totalRuns,
      passCount,
      failCount,
      passRatePercent,
      flakinessScore,
      status,
      shouldQuarantine,
      avgDurationMs,
    };
  }

  /**
   * Generates a suite-wide summary of flaky, failing, and quarantine-recommended tests.
   */
  summarizeSuite(): FlakySuiteSummary {
    const flakyTests: TestStabilityReport[] = [];
    const failingTests: TestStabilityReport[] = [];
    const quarantineList: string[] = [];
    let stableCount = 0;

    for (const testId of Array.from(this.history.keys()).sort()) {
      const report = this.evaluateTest(testId);
      if (!report) continue;

      if (report.status === 'stable_pass') {
        stableCount++;
      } else if (report.status === 'flaky') {
        flakyTests.push(report);
        if (report.shouldQuarantine) {
          quarantineList.push(report.testId);
        }
      } else {
        failingTests.push(report);
      }
    }

    return {
      totalTests: this.history.size,
      stableCount,
      flakyTests,
      failingTests,
      quarantineList,
    };
  }

  /**
   * Clears recorded run history.
   */
  clear(): void {
    this.history.clear();
  }
}
