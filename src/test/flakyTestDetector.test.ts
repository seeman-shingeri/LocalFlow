import { describe, it, expect, beforeEach } from 'vitest';
import { FlakyTestDetector } from '@/lib/flakyTestDetector';

describe('Flaky Test Detection & Quarantine Analyzer (flakyTestDetector)', () => {
  let detector: FlakyTestDetector;

  beforeEach(() => {
    detector = new FlakyTestDetector(0.1); // 10% failure threshold for quarantine
  });

  it('classifies consistently passing tests as stable_pass with 0 flakiness score', () => {
    detector.recordBulk([
      { testId: 'auth.login', passed: true, durationMs: 25 },
      { testId: 'auth.login', passed: true, durationMs: 30 },
      { testId: 'auth.login', passed: true, durationMs: 20 },
    ]);

    const report = detector.evaluateTest('auth.login');
    expect(report).not.toBeNull();
    expect(report?.status).toBe('stable_pass');
    expect(report?.flakinessScore).toBe(0);
    expect(report?.passRatePercent).toBe(100);
    expect(report?.shouldQuarantine).toBe(false);
    expect(report?.avgDurationMs).toBe(25);
  });

  it('detects alternating pass/fail runs as flaky and flags for quarantine', () => {
    detector.recordBulk([
      { testId: 'realtime.reconnect', passed: true, durationMs: 40 },
      { testId: 'realtime.reconnect', passed: false, durationMs: 120 },
      { testId: 'realtime.reconnect', passed: true, durationMs: 45 },
      { testId: 'realtime.reconnect', passed: false, durationMs: 115 },
    ]);

    const report = detector.evaluateTest('realtime.reconnect');
    expect(report?.status).toBe('flaky');
    expect(report?.flakinessScore).toBe(1); // 3 transitions / 3 intervals
    expect(report?.passRatePercent).toBe(50);
    expect(report?.shouldQuarantine).toBe(true);
  });

  it('classifies 0% pass rate as consistently_failing rather than flaky', () => {
    detector.recordBulk([
      { testId: 'broken.test', passed: false, durationMs: 10 },
      { testId: 'broken.test', passed: false, durationMs: 12 },
    ]);

    const report = detector.evaluateTest('broken.test');
    expect(report?.status).toBe('consistently_failing');
    expect(report?.shouldQuarantine).toBe(false);
  });

  it('summarizes suite stability and quarantine candidates accurately', () => {
    detector.recordBulk([
      { testId: 't.stable', passed: true, durationMs: 10 },
      { testId: 't.flaky', passed: true, durationMs: 20 },
      { testId: 't.flaky', passed: false, durationMs: 30 },
      { testId: 't.failing', passed: false, durationMs: 15 },
    ]);

    const summary = detector.summarizeSuite();
    expect(summary.totalTests).toBe(3);
    expect(summary.stableCount).toBe(1);
    expect(summary.flakyTests).toHaveLength(1);
    expect(summary.failingTests).toHaveLength(1);
    expect(summary.quarantineList).toEqual(['t.flaky']);
  });
});
