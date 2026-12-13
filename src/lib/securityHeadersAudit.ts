/**
 * LocalFlow AI — Security Headers Audit & Hardening Evaluator
 *
 * Audits HTTP security response headers against OWASP recommendations
 * (CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy)
 * and provides hardened header presets for production deployments.
 */

export interface SecurityHeaderFinding {
  header: string;
  present: boolean;
  valid: boolean;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  recommendation?: string;
}

export interface SecurityHeadersAuditReport {
  score: number;
  isHardened: boolean;
  findings: SecurityHeaderFinding[];
  missingHeaders: string[];
}

export const RECOMMENDED_SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co; frame-ancestors 'none';",
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

/**
 * Normalizes header keys to lowercase for case-insensitive lookup.
 */
function normalizeHeaders(headers: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    normalized[key.toLowerCase().trim()] = value.trim();
  }
  return normalized;
}

/**
 * Audits HTTP response headers against OWASP security standards.
 */
export function auditSecurityHeaders(
  rawHeaders: Record<string, string>
): SecurityHeadersAuditReport {
  const headers = normalizeHeaders(rawHeaders);
  const findings: SecurityHeaderFinding[] = [];
  const missingHeaders: string[] = [];

  // 1. Content-Security-Policy
  const csp = headers['content-security-policy'];
  if (!csp) {
    missingHeaders.push('Content-Security-Policy');
    findings.push({
      header: 'Content-Security-Policy',
      present: false,
      valid: false,
      severity: 'critical',
      message: 'Content-Security-Policy header is missing.',
      recommendation: RECOMMENDED_SECURITY_HEADERS['Content-Security-Policy'],
    });
  } else if (/unsafe-eval/i.test(csp) || /script-src[^;]*\*/i.test(csp)) {
    findings.push({
      header: 'Content-Security-Policy',
      present: true,
      valid: false,
      severity: 'warning',
      message: 'CSP contains unsafe-eval or wildcard script-src.',
      recommendation: RECOMMENDED_SECURITY_HEADERS['Content-Security-Policy'],
    });
  } else {
    findings.push({
      header: 'Content-Security-Policy',
      present: true,
      valid: true,
      severity: 'info',
      message: 'CSP configured cleanly.',
    });
  }

  // 2. Strict-Transport-Security
  const hsts = headers['strict-transport-security'];
  if (!hsts) {
    missingHeaders.push('Strict-Transport-Security');
    findings.push({
      header: 'Strict-Transport-Security',
      present: false,
      valid: false,
      severity: 'critical',
      message: 'HSTS header is missing.',
      recommendation: RECOMMENDED_SECURITY_HEADERS['Strict-Transport-Security'],
    });
  } else {
    const maxAgeMatch = hsts.match(/max-age=(\d+)/i);
    const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 0;
    const valid = maxAge >= 31536000;
    findings.push({
      header: 'Strict-Transport-Security',
      present: true,
      valid,
      severity: valid ? 'info' : 'warning',
      message: valid
        ? 'HSTS max-age meets >= 1 year requirement.'
        : 'HSTS max-age is below recommended 31536000 seconds.',
    });
  }

  // 3. X-Content-Type-Options
  const xcto = headers['x-content-type-options'];
  if (!xcto) {
    missingHeaders.push('X-Content-Type-Options');
    findings.push({
      header: 'X-Content-Type-Options',
      present: false,
      valid: false,
      severity: 'warning',
      message: 'X-Content-Type-Options header is missing.',
      recommendation: 'nosniff',
    });
  } else {
    const valid = xcto.toLowerCase() === 'nosniff';
    findings.push({
      header: 'X-Content-Type-Options',
      present: true,
      valid,
      severity: valid ? 'info' : 'warning',
      message: valid ? 'MIME-sniffing protection enabled.' : 'Expected value "nosniff".',
    });
  }

  // 4. X-Frame-Options
  const xfo = headers['x-frame-options'];
  if (!xfo) {
    missingHeaders.push('X-Frame-Options');
    findings.push({
      header: 'X-Frame-Options',
      present: false,
      valid: false,
      severity: 'warning',
      message: 'X-Frame-Options header is missing.',
      recommendation: 'DENY',
    });
  } else {
    const valid = /^(deny|sameorigin)$/i.test(xfo);
    findings.push({
      header: 'X-Frame-Options',
      present: true,
      valid,
      severity: valid ? 'info' : 'warning',
      message: valid ? 'Clickjacking protection active.' : 'Expected DENY or SAMEORIGIN.',
    });
  }

  // 5. Referrer-Policy
  const rp = headers['referrer-policy'];
  if (!rp) {
    missingHeaders.push('Referrer-Policy');
    findings.push({
      header: 'Referrer-Policy',
      present: false,
      valid: false,
      severity: 'warning',
      message: 'Referrer-Policy header is missing.',
      recommendation: RECOMMENDED_SECURITY_HEADERS['Referrer-Policy'],
    });
  } else {
    findings.push({
      header: 'Referrer-Policy',
      present: true,
      valid: true,
      severity: 'info',
      message: 'Referrer-Policy configured.',
    });
  }

  // 6. Permissions-Policy
  const pp = headers['permissions-policy'];
  if (!pp) {
    missingHeaders.push('Permissions-Policy');
    findings.push({
      header: 'Permissions-Policy',
      present: false,
      valid: false,
      severity: 'info',
      message: 'Permissions-Policy header is missing.',
      recommendation: RECOMMENDED_SECURITY_HEADERS['Permissions-Policy'],
    });
  } else {
    findings.push({
      header: 'Permissions-Policy',
      present: true,
      valid: true,
      severity: 'info',
      message: 'Permissions-Policy configured.',
    });
  }

  const validCount = findings.filter((f) => f.valid).length;
  const score = Math.round((validCount / findings.length) * 100);
  const hasCritical = findings.some((f) => !f.valid && f.severity === 'critical');

  return {
    score,
    isHardened: !hasCritical && score >= 80,
    findings,
    missingHeaders,
  };
}
