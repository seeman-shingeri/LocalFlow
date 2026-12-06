/**
 * LocalFlow AI — Service & API Documentation Generator
 *
 * Parses TypeScript service method signatures and JSDoc blocks or structured
 * endpoint specs to produce Markdown API references and JSON endpoint catalogs.
 */

export interface ApiParamSpec {
  name: string;
  type: string;
  required: boolean;
  description?: string;
}

export interface ApiEndpointSpec {
  service: string;
  method: string;
  description: string;
  requiresWorkspaceId: boolean;
  params: ApiParamSpec[];
  returnType: string;
  exampleCall?: string;
}

export interface GeneratedApiDocs {
  generatedAt: string;
  totalEndpoints: number;
  services: string[];
  endpoints: ApiEndpointSpec[];
  markdown: string;
}

/**
 * Extracts exported async service methods and optional JSDoc comments from TypeScript source.
 */
export function extractServiceEndpointsFromSource(
  serviceName: string,
  sourceCode: string
): ApiEndpointSpec[] {
  const endpoints: ApiEndpointSpec[] = [];
  // Matches optional JSDoc block followed by `async methodName(params): Promise<ReturnType>`
  const methodRegex =
    /(?:\/\*\*([\s\S]*?)\*\/\s*)?async\s+([a-zA-Z0-9_]+)\s*\(([^)]*)\)\s*(?::\s*Promise<([^>]+)>)?/g;

  let match: RegExpExecArray | null;
  while ((match = methodRegex.exec(sourceCode)) !== null) {
    const [, rawDoc = '', methodName, rawParams, returnType = 'unknown'] = match;

    const description =
      rawDoc
        .split('\n')
        .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
        .filter((line) => line && !line.startsWith('@'))
        .join(' ') || `Executes ${serviceName}.${methodName}`;

    const params: ApiParamSpec[] = rawParams
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((paramStr) => {
        const [namePart, typePart = 'unknown'] = paramStr.split(':').map((s) => s.trim());
        const isOptional = namePart.endsWith('?');
        const cleanName = namePart.replace(/\?$/, '');
        return {
          name: cleanName,
          type: typePart,
          required: !isOptional,
        };
      });

    const requiresWorkspaceId = params.some((p) =>
      /workspaceId|workspace_id/i.test(p.name)
    );

    endpoints.push({
      service: serviceName,
      method: methodName,
      description,
      requiresWorkspaceId,
      params,
      returnType: `Promise<${returnType.trim()}>`,
    });
  }

  return endpoints;
}

/**
 * Generates unified Markdown API documentation from a list of endpoint specifications.
 */
export function generateApiDocumentation(endpoints: ApiEndpointSpec[]): GeneratedApiDocs {
  const services = Array.from(new Set(endpoints.map((e) => e.service))).sort();
  const lines: string[] = [
    '# LocalFlow AI — Service & API Reference',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Total Endpoints: ${endpoints.length}`,
    '',
  ];

  for (const service of services) {
    lines.push(`## \`${service}\``, '');
    const serviceEndpoints = endpoints.filter((e) => e.service === service);

    for (const ep of serviceEndpoints) {
      const paramSig = ep.params
        .map((p) => `${p.name}${p.required ? '' : '?'}: ${p.type}`)
        .join(', ');
      lines.push(`### \`${ep.service}.${ep.method}(${paramSig}): ${ep.returnType}\``);
      lines.push('', ep.description, '');
      lines.push(`- **Tenant Isolated (\`workspaceId\`)**: ${ep.requiresWorkspaceId ? 'Yes' : 'No'}`);

      if (ep.params.length > 0) {
        lines.push('- **Parameters**:');
        for (const p of ep.params) {
          const reqLabel = p.required ? 'required' : 'optional';
          lines.push(`  - \`${p.name}\` (\`${p.type}\`, ${reqLabel})${p.description ? ` — ${p.description}` : ''}`);
        }
      }

      if (ep.exampleCall) {
        lines.push('', '```ts', ep.exampleCall, '```');
      }
      lines.push('');
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    totalEndpoints: endpoints.length,
    services,
    endpoints,
    markdown: lines.join('\n').trim(),
  };
}
