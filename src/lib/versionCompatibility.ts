/**
 * LocalFlow AI — Version Compatibility Checker
 *
 * Parses SemVer versions, evaluates compatibility ranges (^, ~, >=, >, <=, <),
 * and checks runtime compatibility across app, Node, and database schema versions.
 */

export interface SemverParts {
  major: number;
  minor: number;
  patch: number;
}

export interface CompatibilityCheckItem {
  component: string;
  currentVersion: string;
  requiredRange: string;
  compatible: boolean;
  message: string;
}

export interface CompatibilityReport {
  allCompatible: boolean;
  checks: CompatibilityCheckItem[];
}

/**
 * Parses a SemVer string (ignoring leading `v`). Returns null if malformed.
 */
export function parseSemver(version: string): SemverParts | null {
  const clean = version.trim().replace(/^v/i, '');
  const match = clean.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) return null;

  return {
    major: parseInt(match[1], 10),
    minor: match[2] !== undefined ? parseInt(match[2], 10) : 0,
    patch: match[3] !== undefined ? parseInt(match[3], 10) : 0,
  };
}

/**
 * Compares two SemVer versions: returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareSemver(a: SemverParts, b: SemverParts): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;
  return 0;
}

/**
 * Evaluates whether `version` satisfies a single SemVer range expression.
 */
export function satisfiesRange(version: string, range: string): boolean {
  const v = parseSemver(version);
  if (!v) return false;

  const trimmed = range.trim();
  if (trimmed === '*' || trimmed === 'latest') return true;

  if (trimmed.startsWith('^')) {
    const base = parseSemver(trimmed.slice(1));
    if (!base) return false;
    return v.major === base.major && compareSemver(v, base) >= 0;
  }

  if (trimmed.startsWith('~')) {
    const base = parseSemver(trimmed.slice(1));
    if (!base) return false;
    return v.major === base.major && v.minor === base.minor && v.patch >= base.patch;
  }

  if (trimmed.startsWith('>=')) {
    const base = parseSemver(trimmed.slice(2));
    return base ? compareSemver(v, base) >= 0 : false;
  }

  if (trimmed.startsWith('<=')) {
    const base = parseSemver(trimmed.slice(2));
    return base ? compareSemver(v, base) <= 0 : false;
  }

  if (trimmed.startsWith('>')) {
    const base = parseSemver(trimmed.slice(1));
    return base ? compareSemver(v, base) === 1 : false;
  }

  if (trimmed.startsWith('<')) {
    const base = parseSemver(trimmed.slice(1));
    return base ? compareSemver(v, base) === -1 : false;
  }

  const exact = parseSemver(trimmed);
  return exact ? compareSemver(v, exact) === 0 : false;
}

/**
 * Evaluates compatibility across multiple named runtime/schema components.
 */
export function checkVersionCompatibility(
  targets: Array<{ component: string; currentVersion: string; requiredRange: string }>
): CompatibilityReport {
  const checks: CompatibilityCheckItem[] = targets.map((t) => {
    const compatible = satisfiesRange(t.currentVersion, t.requiredRange);
    return {
      ...t,
      compatible,
      message: compatible
        ? `${t.component} v${t.currentVersion} satisfies "${t.requiredRange}".`
        : `${t.component} v${t.currentVersion} is incompatible with required "${t.requiredRange}".`,
    };
  });

  return {
    allCompatible: checks.every((c) => c.compatible),
    checks,
  };
}
