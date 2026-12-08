/**
 * LocalFlow AI — Project Dependency Graph & Circular Import Detector
 *
 * Parses TypeScript/React module imports, resolves `@/` and relative paths,
 * detects circular dependencies via DFS, identifies root/leaf nodes,
 * and exports a Mermaid flowchart diagram.
 */

export interface DependencyGraphReport {
  nodes: string[];
  edges: Record<string, string[]>;
  circularDependencies: string[][];
  leafModules: string[];
  mermaidDiagram: string;
}

/**
 * Resolves a relative or `@/` import specifier against the importing file's path.
 */
export function resolveModuleImport(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith('@/') && !specifier.startsWith('.')) {
    // External npm dependency (e.g. 'react', 'lucide-react')
    return null;
  }

  if (specifier.startsWith('@/')) {
    return `src/${specifier.slice(2)}`.replace(/\.(ts|tsx)$/, '');
  }

  const fromParts = fromFile.replace(/\\/g, '/').split('/');
  fromParts.pop(); // remove filename

  for (const seg of specifier.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') {
      fromParts.pop();
    } else {
      fromParts.push(seg);
    }
  }

  return fromParts.join('/').replace(/\.(ts|tsx)$/, '');
}

/**
 * Extracts internal import paths from TypeScript/TSX source code.
 */
export function extractInternalImports(filePath: string, sourceCode: string): string[] {
  const imports = new Set<string>();
  const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;

  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(sourceCode)) !== null) {
    const resolved = resolveModuleImport(filePath, match[1]);
    if (resolved) {
      imports.add(resolved);
    }
  }

  return Array.from(imports).sort();
}

/**
 * Detects circular dependencies using DFS three-color marking.
 */
export function findCircularDependencies(edges: Record<string, string[]>): string[][] {
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;

  const color = new Map<string, number>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  const dfs = (node: string) => {
    color.set(node, GRAY);
    stack.push(node);

    for (const neighbor of edges[node] || []) {
      const neighborColor = color.get(neighbor) ?? WHITE;
      if (neighborColor === GRAY) {
        const cycleStart = stack.indexOf(neighbor);
        if (cycleStart !== -1) {
          cycles.push([...stack.slice(cycleStart), neighbor]);
        }
      } else if (neighborColor === WHITE) {
        dfs(neighbor);
      }
    }

    stack.pop();
    color.set(node, BLACK);
  };

  for (const node of Object.keys(edges).sort()) {
    if ((color.get(node) ?? WHITE) === WHITE) {
      dfs(node);
    }
  }

  return cycles;
}

/**
 * Builds a complete DependencyGraphReport from a map of `{ filePath: sourceCode }`.
 */
export function buildDependencyGraph(files: Record<string, string>): DependencyGraphReport {
  const edges: Record<string, string[]> = {};
  const nodeSet = new Set<string>();

  for (const [rawPath, content] of Object.entries(files)) {
    const normalizedNode = rawPath.replace(/\\/g, '/').replace(/\.(ts|tsx)$/, '');
    nodeSet.add(normalizedNode);
    const deps = extractInternalImports(rawPath, content);
    edges[normalizedNode] = deps;
    for (const dep of deps) {
      nodeSet.add(dep);
    }
  }

  const nodes = Array.from(nodeSet).sort();
  const circularDependencies = findCircularDependencies(edges);
  const leafModules = nodes.filter((n) => (edges[n] || []).length === 0);

  const mermaidLines = ['flowchart LR'];
  for (const [from, toList] of Object.entries(edges)) {
    const fromId = from.replace(/[^a-zA-Z0-9_]/g, '_');
    for (const to of toList) {
      const toId = to.replace(/[^a-zA-Z0-9_]/g, '_');
      mermaidLines.push(`  ${fromId}["${from}"] --> ${toId}["${to}"]`);
    }
  }

  return {
    nodes,
    edges,
    circularDependencies,
    leafModules,
    mermaidDiagram: mermaidLines.join('\n'),
  };
}
