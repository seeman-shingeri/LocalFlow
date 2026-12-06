import { describe, it, expect } from 'vitest';
import {
  extractServiceEndpointsFromSource,
  generateApiDocumentation,
} from '@/lib/apiDocGenerator';

describe('API Documentation Generator (apiDocGenerator)', () => {
  const sampleServiceSource = `
    export const customerService = {
      /**
       * Fetches all customers for a given workspace.
       */
      async getAll(workspaceId: string, search?: string): Promise<Customer[]> {
        return [];
      },

      async delete(id: string, workspaceId: string): Promise<void> {}
    };
  `;

  it('extracts async service methods, JSDoc descriptions, and tenant isolation flags', () => {
    const endpoints = extractServiceEndpointsFromSource('customerService', sampleServiceSource);

    expect(endpoints).toHaveLength(2);
    expect(endpoints[0].method).toBe('getAll');
    expect(endpoints[0].description).toBe('Fetches all customers for a given workspace.');
    expect(endpoints[0].requiresWorkspaceId).toBe(true);
    expect(endpoints[0].params).toEqual([
      { name: 'workspaceId', type: 'string', required: true },
      { name: 'search', type: 'string', required: false },
    ]);
    expect(endpoints[0].returnType).toBe('Promise<Customer[]>');
  });

  it('generates structured Markdown API documentation grouped by service', () => {
    const endpoints = extractServiceEndpointsFromSource('customerService', sampleServiceSource);
    const docs = generateApiDocumentation(endpoints);

    expect(docs.totalEndpoints).toBe(2);
    expect(docs.services).toEqual(['customerService']);
    expect(docs.markdown).toContain('# LocalFlow AI — Service & API Reference');
    expect(docs.markdown).toContain('## `customerService`');
    expect(docs.markdown).toContain('`customerService.getAll(workspaceId: string, search?: string): Promise<Customer[]>`');
    expect(docs.markdown).toContain('Tenant Isolated (`workspaceId`)**: Yes');
  });

  it('handles example calls and empty parameter lists cleanly', () => {
    const docs = generateApiDocumentation([
      {
        service: 'healthService',
        method: 'ping',
        description: 'Checks backend availability.',
        requiresWorkspaceId: false,
        params: [],
        returnType: 'Promise<boolean>',
        exampleCall: 'await healthService.ping();',
      },
    ]);

    expect(docs.markdown).toContain('Tenant Isolated (`workspaceId`)**: No');
    expect(docs.markdown).toContain('await healthService.ping();');
  });
});
