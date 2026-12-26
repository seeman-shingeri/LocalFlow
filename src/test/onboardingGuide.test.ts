import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Project Onboarding Guide Validation (onboardingGuide)', () => {
  const guidePath = path.resolve(process.cwd(), 'docs/ONBOARDING.md');

  it('exists and documents prerequisites, quick start, commands, and structure', () => {
    expect(fs.existsSync(guidePath)).toBe(true);
    const content = fs.readFileSync(guidePath, 'utf-8');

    expect(content).toContain('## 1. Prerequisites');
    expect(content).toContain('## 2. Quick Start');
    expect(content).toContain('## 3. Core Commands');
    expect(content).toContain('## 4. Repository Structure');
    expect(content).toContain('npm run dev');
    expect(content).toContain('npx tsc --noEmit');
    expect(content).toContain('npm run build');
  });

  it('links to valid ADR documents and enforces secret hygiene guidance', () => {
    const content = fs.readFileSync(guidePath, 'utf-8');
    expect(content).toContain('service_role');
    expect(content).toContain('./adr/0001-dual-storage-adapter.md');
    expect(content).toContain('./adr/0002-multi-tenant-rls-isolation.md');
    expect(fs.existsSync(path.resolve(process.cwd(), 'docs/adr/0001-dual-storage-adapter.md'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'docs/adr/0002-multi-tenant-rls-isolation.md'))).toBe(true);
  });
});
