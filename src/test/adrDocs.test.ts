import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Architecture Decision Records Validation (adrDocs)', () => {
  const adrDir = path.resolve(process.cwd(), 'docs/adr');
  const readmePath = path.join(adrDir, 'README.md');

  it('contains an index README.md listing every ADR file', () => {
    expect(fs.existsSync(readmePath)).toBe(true);
    const readme = fs.readFileSync(readmePath, 'utf-8');
    const adrFiles = fs
      .readdirSync(adrDir)
      .filter((f) => /^\d{4}-.*\.md$/.test(f));

    expect(adrFiles.length).toBeGreaterThanOrEqual(2);
    for (const file of adrFiles) {
      expect(readme).toContain(file);
    }
  });

  it('enforces standard ADR sections (Status, Context, Decision, Consequences)', () => {
    const adrFiles = fs
      .readdirSync(adrDir)
      .filter((f) => /^\d{4}-.*\.md$/.test(f));

    for (const file of adrFiles) {
      const content = fs.readFileSync(path.join(adrDir, file), 'utf-8');
      expect(content).toContain('**Status**:');
      expect(content).toContain('## Context');
      expect(content).toContain('## Decision');
      expect(content).toContain('## Consequences');
    }
  });
});
