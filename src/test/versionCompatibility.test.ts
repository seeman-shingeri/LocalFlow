import { describe, it, expect } from 'vitest';
import {
  parseSemver,
  satisfiesRange,
  checkVersionCompatibility,
} from '@/lib/versionCompatibility';

describe('Version Compatibility Checker (versionCompatibility)', () => {
  it('parses SemVer strings with optional leading v', () => {
    expect(parseSemver('v1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 });
    expect(parseSemver('2.0')).toEqual({ major: 2, minor: 0, patch: 0 });
    expect(parseSemver('invalid')).toBeNull();
  });

  it('evaluates caret, tilde, comparator, and exact ranges accurately', () => {
    expect(satisfiesRange('1.4.2', '^1.2.0')).toBe(true);
    expect(satisfiesRange('2.0.0', '^1.2.0')).toBe(false);
    expect(satisfiesRange('1.2.9', '~1.2.3')).toBe(true);
    expect(satisfiesRange('1.3.0', '~1.2.3')).toBe(false);
    expect(satisfiesRange('20.11.0', '>=18.0.0')).toBe(true);
    expect(satisfiesRange('16.20.0', '>=18.0.0')).toBe(false);
    expect(satisfiesRange('1.0.0', '1.0.0')).toBe(true);
  });

  it('aggregates compatibility checks across multiple runtime components', () => {
    const report = checkVersionCompatibility([
      { component: 'node', currentVersion: '20.12.0', requiredRange: '>=18.0.0' },
      { component: 'db-schema', currentVersion: '1.2.0', requiredRange: '^1.0.0' },
      { component: 'react', currentVersion: '17.0.2', requiredRange: '^18.0.0' },
    ]);

    expect(report.allCompatible).toBe(false);
    expect(report.checks[0].compatible).toBe(true);
    expect(report.checks[1].compatible).toBe(true);
    expect(report.checks[2].compatible).toBe(false);
    expect(report.checks[2].message).toContain('incompatible');
  });
});
