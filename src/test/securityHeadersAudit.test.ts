import { describe, it, expect } from 'vitest';
import {
  auditSecurityHeaders,
  RECOMMENDED_SECURITY_HEADERS,
} from '@/lib/securityHeadersAudit';

describe('Security Headers Audit & Hardening Evaluator (securityHeadersAudit)', () => {
  it('scores 100 and marks hardened when all recommended OWASP headers are present', () => {
    const report = auditSecurityHeaders(RECOMMENDED_SECURITY_HEADERS);

    expect(report.score).toBe(100);
    expect(report.isHardened).toBe(true);
    expect(report.missingHeaders).toEqual([]);
    expect(report.findings.every((f) => f.valid)).toBe(true);
  });

  it('flags missing CSP and HSTS as critical failures', () => {
    const report = auditSecurityHeaders({
      'X-Content-Type-Options': 'nosniff',
    });

    expect(report.isHardened).toBe(false);
    expect(report.missingHeaders).toContain('Content-Security-Policy');
    expect(report.missingHeaders).toContain('Strict-Transport-Security');
    expect(
      report.findings.filter((f) => !f.valid && f.severity === 'critical')
    ).toHaveLength(2);
  });

  it('detects unsafe-eval in CSP and weak HSTS max-age', () => {
    const report = auditSecurityHeaders({
      'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-eval'",
      'strict-transport-security': 'max-age=300',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'SAMEORIGIN',
      'referrer-policy': 'no-referrer',
      'permissions-policy': 'camera=()',
    });

    const csp = report.findings.find((f) => f.header === 'Content-Security-Policy');
    const hsts = report.findings.find((f) => f.header === 'Strict-Transport-Security');

    expect(csp?.valid).toBe(false);
    expect(csp?.message).toContain('unsafe-eval');
    expect(hsts?.valid).toBe(false);
    expect(hsts?.message).toContain('below recommended 31536000');
  });
});
