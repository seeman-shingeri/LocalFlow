/**
 * LocalFlow AI — Authentication Flow Monitoring & Anomaly Detector
 *
 * Monitors login, signup, token refresh, and password reset flows with PII masking,
 * latency tracking, failure rate calculation, and brute-force burst detection.
 */

import { maskEmail } from './piiMasker';

export type AuthEventType =
  | 'login_success'
  | 'login_failure'
  | 'signup_success'
  | 'signup_failure'
  | 'password_reset'
  | 'token_refresh'
  | 'logout';

export interface AuthFlowEvent {
  id: string;
  type: AuthEventType;
  maskedIdentity: string;
  durationMs: number;
  timestamp: number;
  reason?: string;
}

export interface AuthHealthMetrics {
  totalAttempts: number;
  loginSuccessCount: number;
  loginFailureCount: number;
  loginSuccessRatePercent: number;
  avgLoginLatencyMs: number;
  flaggedSuspiciousIdentities: string[];
}

export class AuthFlowMonitor {
  private events: AuthFlowEvent[] = [];
  private maxEvents: number;
  private burstFailureThreshold: number;
  private burstWindowMs: number;

  constructor(
    maxEvents: number = 200,
    burstFailureThreshold: number = 5,
    burstWindowMs: number = 5 * 60 * 1000
  ) {
    this.maxEvents = maxEvents;
    this.burstFailureThreshold = burstFailureThreshold;
    this.burstWindowMs = burstWindowMs;
  }

  /**
   * Records an authentication flow event, masking any email identifier.
   */
  record(
    type: AuthEventType,
    emailOrId: string,
    durationMs: number = 0,
    reason?: string
  ): AuthFlowEvent {
    const maskedIdentity = emailOrId.includes('@')
      ? maskEmail(emailOrId)
      : emailOrId || 'anonymous';

    const event: AuthFlowEvent = {
      id: `auth-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type,
      maskedIdentity,
      durationMs: Math.max(0, durationMs),
      timestamp: Date.now(),
      ...(reason ? { reason } : {}),
    };

    this.events.push(event);
    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }

    return event;
  }

  /**
   * Checks whether a given identity has exceeded the failed login burst threshold.
   */
  isIdentitySuspicious(emailOrId: string, now: number = Date.now()): boolean {
    const masked = emailOrId.includes('@') ? maskEmail(emailOrId) : emailOrId;
    const windowStart = now - this.burstWindowMs;

    const recentFailures = this.events.filter(
      (e) =>
        e.type === 'login_failure' &&
        e.maskedIdentity === masked &&
        e.timestamp >= windowStart
    );

    return recentFailures.length >= this.burstFailureThreshold;
  }

  /**
   * Computes aggregated authentication health metrics and anomaly flags.
   */
  getMetrics(now: number = Date.now()): AuthHealthMetrics {
    const loginSuccesses = this.events.filter((e) => e.type === 'login_success');
    const loginFailures = this.events.filter((e) => e.type === 'login_failure');
    const totalLogins = loginSuccesses.length + loginFailures.length;

    const loginSuccessRatePercent =
      totalLogins > 0
        ? Math.round((loginSuccesses.length / totalLogins) * 10000) / 100
        : 100;

    const loginEvents = [...loginSuccesses, ...loginFailures];
    const avgLoginLatencyMs =
      loginEvents.length > 0
        ? Math.round(
            (loginEvents.reduce((sum, e) => sum + e.durationMs, 0) / loginEvents.length) * 100
          ) / 100
        : 0;

    const uniqueIdentities = Array.from(new Set(loginFailures.map((e) => e.maskedIdentity)));
    const flaggedSuspiciousIdentities = uniqueIdentities
      .filter((id) => this.isIdentitySuspicious(id, now))
      .sort();

    return {
      totalAttempts: this.events.length,
      loginSuccessCount: loginSuccesses.length,
      loginFailureCount: loginFailures.length,
      loginSuccessRatePercent,
      avgLoginLatencyMs,
      flaggedSuspiciousIdentities,
    };
  }

  getEvents(): AuthFlowEvent[] {
    return [...this.events];
  }

  clear(): void {
    this.events = [];
  }
}

export const authFlowMonitor = new AuthFlowMonitor();
