import { describe, it, expect, beforeEach } from 'vitest';
import { AuthFlowMonitor } from '@/lib/authFlowMonitor';

describe('Authentication Flow Monitoring & Anomaly Detector (authFlowMonitor)', () => {
  let monitor: AuthFlowMonitor;

  beforeEach(() => {
    monitor = new AuthFlowMonitor(100, 3, 60000); // 3 failures in 60s triggers alert
  });

  it('records auth events and masks user email addresses', () => {
    const evt = monitor.record('login_success', 'seeman@localflow.in', 140);

    expect(evt.maskedIdentity).toBe('se***@localflow.in');
    expect(evt.durationMs).toBe(140);
    expect(monitor.getEvents()).toHaveLength(1);
  });

  it('computes login success rate and average latency accurately', () => {
    monitor.record('login_success', 'a@example.com', 100);
    monitor.record('login_success', 'b@example.com', 200);
    monitor.record('login_failure', 'c@example.com', 300, 'Invalid password');

    const metrics = monitor.getMetrics();
    expect(metrics.loginSuccessCount).toBe(2);
    expect(metrics.loginFailureCount).toBe(1);
    expect(metrics.loginSuccessRatePercent).toBe(66.67);
    expect(metrics.avgLoginLatencyMs).toBe(200);
  });

  it('flags brute-force login failure bursts for masked identities', () => {
    monitor.record('login_failure', 'victim@example.com', 50, 'Wrong password');
    monitor.record('login_failure', 'victim@example.com', 55, 'Wrong password');
    expect(monitor.isIdentitySuspicious('victim@example.com')).toBe(false);

    monitor.record('login_failure', 'victim@example.com', 60, 'Wrong password');
    expect(monitor.isIdentitySuspicious('victim@example.com')).toBe(true);

    const metrics = monitor.getMetrics();
    expect(metrics.flaggedSuspiciousIdentities).toEqual(['vi***@example.com']);
  });
});
