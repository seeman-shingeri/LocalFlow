import { describe, it, expect } from 'vitest';
import {
  detectBreakingChanges,
  ContractSnapshot,
} from '@/lib/breakingChangeDetector';

describe('API & Contract Breaking Change Detector (breakingChangeDetector)', () => {
  it('detects removed endpoints, newly required params, removed fields, and type changes', () => {
    const before: ContractSnapshot = {
      endpoints: {
        'customerService.getAll': {
          requiredParams: ['workspaceId'],
          responseFields: { id: 'string', name: 'string', email: 'string|null' },
        },
        'legacyService.sync': {
          requiredParams: [],
          responseFields: { ok: 'boolean' },
        },
      },
    };

    const after: ContractSnapshot = {
      endpoints: {
        'customerService.getAll': {
          requiredParams: ['workspaceId', 'region'],
          responseFields: { id: 'number', name: 'string' },
        },
      },
    };

    const report = detectBreakingChanges(before, after);
    expect(report.hasBreakingChanges).toBe(true);
    expect(report.recommendedBump).toBe('major');
    expect(report.breakingChanges.map((c) => c.kind)).toEqual([
      'endpoint_removed',
      'required_param_added',
      'response_field_type_changed',
      'response_field_removed',
    ]);
  });

  it('classifies additive optional changes as non-breaking minor bump', () => {
    const before: ContractSnapshot = {
      endpoints: {
        'invoiceService.getAll': {
          requiredParams: ['workspaceId'],
          responseFields: { id: 'string', total_amount: 'number' },
        },
      },
    };

    const after: ContractSnapshot = {
      endpoints: {
        'invoiceService.getAll': {
          requiredParams: ['workspaceId'],
          optionalParams: ['status'],
          responseFields: { id: 'string', total_amount: 'number', currency: 'string' },
        },
        'invoiceService.exportPdf': {
          requiredParams: ['id'],
          responseFields: { url: 'string' },
        },
      },
    };

    const report = detectBreakingChanges(before, after);
    expect(report.hasBreakingChanges).toBe(false);
    expect(report.recommendedBump).toBe('minor');
    expect(report.nonBreakingChanges).toHaveLength(3);
  });

  it('reports none bump when contracts are identical', () => {
    const snapshot: ContractSnapshot = {
      endpoints: {
        'health.ping': { requiredParams: [], responseFields: { ok: 'boolean' } },
      },
    };

    const report = detectBreakingChanges(snapshot, snapshot);
    expect(report.hasBreakingChanges).toBe(false);
    expect(report.recommendedBump).toBe('none');
  });
});
