import { describe, it, expect } from 'vitest';
import {
  resolveModuleImport,
  extractInternalImports,
  buildDependencyGraph,
} from '@/lib/dependencyGraph';

describe('Project Dependency Graph (dependencyGraph)', () => {
  it('resolves @/ alias and relative imports while ignoring external packages', () => {
    expect(resolveModuleImport('src/services/invoiceService.ts', '@/lib/utils')).toBe(
      'src/lib/utils'
    );
    expect(resolveModuleImport('src/services/invoiceService.ts', './customerService')).toBe(
      'src/services/customerService'
    );
    expect(resolveModuleImport('src/pages/InvoicesPage.tsx', '../lib/supabase')).toBe(
      'src/lib/supabase'
    );
    expect(resolveModuleImport('src/App.tsx', 'react')).toBeNull();
  });

  it('extracts internal imports and builds an acyclic dependency graph with Mermaid output', () => {
    const graph = buildDependencyGraph({
      'src/pages/DashboardPage.tsx': `
        import React from 'react';
        import { analyticsService } from '@/services/analyticsService';
      `,
      'src/services/analyticsService.ts': `
        import { formatCurrency } from '../lib/utils';
      `,
      'src/lib/utils.ts': `export const formatCurrency = (n: number) => String(n);`,
    });

    expect(graph.circularDependencies).toEqual([]);
    expect(graph.leafModules).toEqual(['src/lib/utils']);
    expect(graph.edges['src/pages/DashboardPage']).toEqual(['src/services/analyticsService']);
    expect(graph.mermaidDiagram).toContain('flowchart LR');
    expect(graph.mermaidDiagram).toContain('src/pages/DashboardPage');
  });

  it('detects circular dependencies between modules', () => {
    const graph = buildDependencyGraph({
      'src/a.ts': `import { b } from './b';`,
      'src/b.ts': `import { a } from './a';`,
    });

    expect(graph.circularDependencies).toHaveLength(1);
    expect(graph.circularDependencies[0]).toEqual(['src/a', 'src/b', 'src/a']);
  });

  it('ignores external package imports during extraction', () => {
    const imports = extractInternalImports(
      'src/App.tsx',
      `import { useState } from 'react';\nimport { Button } from '@/components/ui/Button';`
    );
    expect(imports).toEqual(['src/components/ui/Button']);
  });
});
