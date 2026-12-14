/**
 * LocalFlow AI — Sensitive Information & Secret Scanner
 *
 * Scans source files and configuration strings for accidentally committed secrets
 * (private keys, AWS keys, GitHub tokens, Supabase service_role secrets, DB URIs)
 * while redacting matched values in reports.
 */

export interface SecretFinding {
  filePath: string;
  line: number;
  ruleId: string;
  severity: 'critical' | 'high';
  description: string;
  redactedMatch: string;
}

export interface SecretScanReport {
  clean: boolean;
  scannedFiles: number;
  findings: SecretFinding[];
}

interface SecretRule {
  id: string;
  severity: 'critical' | 'high';
  description: string;
  pattern: RegExp;
}

const SECRET_RULES: SecretRule[] = [
  {
    id: 'PRIVATE_KEY_BLOCK',
    severity: 'critical',
    description: 'PEM private key header detected',
    pattern: /-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/,
  },
  {
    id: 'AWS_ACCESS_KEY_ID',
    severity: 'critical',
    description: 'AWS Access Key ID detected',
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    id: 'GITHUB_TOKEN',
    severity: 'critical',
    description: 'GitHub Personal Access Token detected',
    pattern: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  },
  {
    id: 'SUPABASE_SERVICE_ROLE_ASSIGNMENT',
    severity: 'critical',
    description: 'Hardcoded Supabase service_role key assignment detected',
    pattern: /service_role\s*[:=]\s*['"][A-Za-z0-9._-]{20,}['"]/i,
  },
  {
    id: 'POSTGRES_URI_WITH_PASSWORD',
    severity: 'high',
    description: 'Database connection URI with embedded password detected',
    pattern: /postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@[^\s'"]+/i,
  },
  {
    id: 'GENERIC_SECRET_LITERAL',
    severity: 'high',
    description: 'Hardcoded API secret or private token literal detected',
    pattern: /(?:api_secret|client_secret|private_key)\s*[:=]\s*['"][A-Za-z0-9_\-+=]{16,}['"]/i,
  },
];

function redactSnippet(raw: string): string {
  if (raw.length <= 8) return '[REDACTED]';
  return `${raw.slice(0, 6)}...[REDACTED]`;
}

/**
 * Scans a map of `{ filePath: content }` for hardcoded secrets.
 */
export function scanFilesForSecrets(files: Record<string, string>): SecretScanReport {
  const findings: SecretFinding[] = [];
  const entries = Object.entries(files);

  for (const [filePath, content] of entries) {
    if (!content) continue;
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      // Skip obvious placeholder templates or env lookups
      if (/your[-_].*here|<secret>|placeholder|process\.env\.|import\.meta\.env\./i.test(lineText)) {
        continue;
      }

      for (const rule of SECRET_RULES) {
        const match = lineText.match(rule.pattern);
        if (match) {
          findings.push({
            filePath,
            line: i + 1,
            ruleId: rule.id,
            severity: rule.severity,
            description: rule.description,
            redactedMatch: redactSnippet(match[0]),
          });
        }
      }
    }
  }

  return {
    clean: findings.length === 0,
    scannedFiles: entries.length,
    findings,
  };
}
