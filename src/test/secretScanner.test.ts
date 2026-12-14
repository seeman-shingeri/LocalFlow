import { describe, it, expect } from 'vitest';
import { scanFilesForSecrets } from '@/lib/secretScanner';

describe('Sensitive Information & Secret Scanner (secretScanner)', () => {
  it('detects hardcoded AWS keys, GitHub tokens, private keys, and DB URIs with redaction', () => {
    const fakeAws = 'AKIA' + 'IOSFODNN7EXAMPLE';
    const fakeGhp = 'ghp_' + '1234567890abcdefghij123456';
    const fakePem = '-----BEGIN ' + 'RSA PRIVATE KEY-----';

    const report = scanFilesForSecrets({
      'src/config.ts': [
        `const aws = "${fakeAws}";`,
        `const gh = "${fakeGhp}";`,
        `const db = "postgresql://admin:supersecret99@db.local:5432/prod";`,
      ].join('\n'),
      'certs/key.pem': fakePem,
    });

    expect(report.clean).toBe(false);
    expect(report.scannedFiles).toBe(2);
    expect(report.findings).toHaveLength(4);
    expect(report.findings.map((f) => f.ruleId)).toEqual([
      'AWS_ACCESS_KEY_ID',
      'GITHUB_TOKEN',
      'POSTGRES_URI_WITH_PASSWORD',
      'PRIVATE_KEY_BLOCK',
    ]);
    // Ensure raw secrets are redacted in findings
    for (const f of report.findings) {
      expect(f.redactedMatch).toContain('[REDACTED]');
      expect(f.redactedMatch).not.toContain('supersecret99');
    }
  });

  it('ignores safe environment variable references and placeholder templates', () => {
    const report = scanFilesForSecrets({
      'src/lib/supabase.ts': `
        const url = import.meta.env.VITE_SUPABASE_URL;
        const service_role = "your-service-role-here";
      `,
    });

    expect(report.clean).toBe(true);
    expect(report.findings).toEqual([]);
  });

  it('detects hardcoded supabase service_role literal assignments', () => {
    const report = scanFilesForSecrets({
      'src/bad.ts': `const service_role = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake";`,
    });

    expect(report.clean).toBe(false);
    expect(report.findings[0].ruleId).toBe('SUPABASE_SERVICE_ROLE_ASSIGNMENT');
    expect(report.findings[0].severity).toBe('critical');
  });
});
