import { describe, it, expect } from 'vitest';
import {
  parseConventionalCommit,
  bumpSemver,
  generateReleaseNotes,
} from '@/lib/releaseNotesGenerator';

describe('Automatic Release Notes Generator (releaseNotesGenerator)', () => {
  it('parses conventional commits with scope and breaking change markers', () => {
    const feat = parseConventionalCommit('abc1234', 'feat(invoicing): add GST breakdown');
    expect(feat.type).toBe('feat');
    expect(feat.scope).toBe('invoicing');
    expect(feat.subject).toBe('add GST breakdown');
    expect(feat.isBreaking).toBe(false);

    const breaking = parseConventionalCommit('def5678', 'feat!: drop legacy v1 auth endpoint');
    expect(breaking.type).toBe('feat');
    expect(breaking.isBreaking).toBe(true);
  });

  it('computes SemVer bumps accurately', () => {
    expect(bumpSemver('1.2.3', 'patch')).toBe('1.2.4');
    expect(bumpSemver('1.2.3', 'minor')).toBe('1.3.0');
    expect(bumpSemver('1.2.3', 'major')).toBe('2.0.0');
  });

  it('categorizes commits and recommends minor bump for features', () => {
    const report = generateReleaseNotes(
      [
        { hash: 'f3e1746', message: 'feat: add api documentation generator' },
        { hash: '66fa7b8', message: 'fix(types): align regression test types' },
        { hash: 'fe8c5b8', message: 'perf: optimize database query coalescing' },
      ],
      { currentVersion: '1.0.0', releaseDate: '2026-12-07' }
    );

    expect(report.recommendedBump).toBe('minor');
    expect(report.version).toBe('1.1.0');
    expect(report.sections.feat).toHaveLength(1);
    expect(report.sections.fix).toHaveLength(1);
    expect(report.sections.perf).toHaveLength(1);
    expect(report.markdown).toContain('# Release v1.1.0 (2026-12-07)');
    expect(report.markdown).toContain('## New Features');
    expect(report.markdown).toContain('**types**: align regression test types (`66fa7b8`)');
  });

  it('recommends major bump when breaking changes are present', () => {
    const report = generateReleaseNotes(
      [{ hash: '1112223', message: 'refactor!: remove deprecated v1 endpoints' }],
      { currentVersion: '1.4.2' }
    );

    expect(report.recommendedBump).toBe('major');
    expect(report.version).toBe('2.0.0');
    expect(report.sections.breaking).toHaveLength(1);
  });
});
