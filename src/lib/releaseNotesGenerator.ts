/**
 * LocalFlow AI — Automatic Release Notes & SemVer Bump Generator
 *
 * Parses Conventional Commits into categorized release sections, determines the
 * recommended Semantic Versioning bump (major/minor/patch), and renders Markdown.
 */

export type CommitCategory =
  | 'breaking'
  | 'feat'
  | 'fix'
  | 'perf'
  | 'security'
  | 'test'
  | 'ci'
  | 'docs'
  | 'chore';

export interface ParsedCommit {
  hash: string;
  type: CommitCategory;
  scope?: string;
  subject: string;
  isBreaking: boolean;
}

export interface ReleaseNotesReport {
  version: string;
  recommendedBump: 'major' | 'minor' | 'patch';
  releaseDate: string;
  totalCommits: number;
  sections: Record<CommitCategory, ParsedCommit[]>;
  markdown: string;
}

const SECTION_LABELS: Record<CommitCategory, string> = {
  breaking: 'Breaking Changes',
  feat: 'New Features',
  perf: 'Performance Improvements',
  security: 'Security Enhancements',
  fix: 'Bug Fixes',
  test: 'Tests & Verification',
  ci: 'CI/CD & Automation',
  docs: 'Documentation',
  chore: 'Maintenance & Chores',
};

/**
 * Parses a single commit subject + hash into a structured Conventional Commit object.
 */
export function parseConventionalCommit(hash: string, rawSubject: string): ParsedCommit {
  const trimmed = rawSubject.trim();
  const match = trimmed.match(/^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i);

  if (!match) {
    return {
      hash,
      type: 'chore',
      subject: trimmed,
      isBreaking: /BREAKING CHANGE/i.test(trimmed),
    };
  }

  const [, rawType, scope, bang, description] = match;
  const lowerType = rawType.toLowerCase();
  const isBreaking = Boolean(bang) || /BREAKING CHANGE/i.test(description);

  const validTypes: CommitCategory[] = [
    'feat',
    'fix',
    'perf',
    'security',
    'test',
    'ci',
    'docs',
    'chore',
  ];

  const type: CommitCategory = validTypes.includes(lowerType as CommitCategory)
    ? (lowerType as CommitCategory)
    : 'chore';

  return {
    hash,
    type,
    ...(scope ? { scope: scope.trim() } : {}),
    subject: description.trim(),
    isBreaking,
  };
}

/**
 * Computes the next SemVer version string given currentVersion and bump type.
 */
export function bumpSemver(
  currentVersion: string,
  bump: 'major' | 'minor' | 'patch'
): string {
  const clean = currentVersion.replace(/^v/i, '').trim();
  const [major = 0, minor = 0, patch = 0] = clean.split('.').map((n) => parseInt(n, 10) || 0);

  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * Generates structured release notes and Markdown from an array of `{ hash, message }` commits.
 */
export function generateReleaseNotes(
  commits: Array<{ hash: string; message: string }>,
  options: {
    currentVersion?: string;
    releaseDate?: string;
  } = {}
): ReleaseNotesReport {
  const {
    currentVersion = '1.0.0',
    releaseDate = new Date().toISOString().split('T')[0],
  } = options;

  const sections: Record<CommitCategory, ParsedCommit[]> = {
    breaking: [],
    feat: [],
    perf: [],
    security: [],
    fix: [],
    test: [],
    ci: [],
    docs: [],
    chore: [],
  };

  let hasBreaking = false;
  let hasFeature = false;

  for (const c of commits) {
    const parsed = parseConventionalCommit(c.hash, c.message);
    if (parsed.isBreaking) {
      hasBreaking = true;
      sections.breaking.push(parsed);
    } else {
      if (parsed.type === 'feat') hasFeature = true;
      sections[parsed.type].push(parsed);
    }
  }

  const recommendedBump: 'major' | 'minor' | 'patch' = hasBreaking
    ? 'major'
    : hasFeature
      ? 'minor'
      : 'patch';

  const nextVersion = bumpSemver(currentVersion, recommendedBump);

  const lines: string[] = [
    `# Release v${nextVersion} (${releaseDate})`,
    '',
    `- **Recommended SemVer Bump**: \`${recommendedBump}\``,
    `- **Included Commits**: ${commits.length}`,
    '',
  ];

  const orderedCategories: CommitCategory[] = [
    'breaking',
    'feat',
    'perf',
    'security',
    'fix',
    'test',
    'ci',
    'docs',
    'chore',
  ];

  for (const cat of orderedCategories) {
    const items = sections[cat];
    if (items.length === 0) continue;

    lines.push(`## ${SECTION_LABELS[cat]}`);
    for (const item of items) {
      const scopePrefix = item.scope ? `**${item.scope}**: ` : '';
      lines.push(`- ${scopePrefix}${item.subject} (\`${item.hash.slice(0, 7)}\`)`);
    }
    lines.push('');
  }

  return {
    version: nextVersion,
    recommendedBump,
    releaseDate,
    totalCommits: commits.length,
    sections,
    markdown: lines.join('\n').trim(),
  };
}
