import { describe, it, expect } from 'vitest';
import {
  measureJsonBytes,
  stripNullishFields,
  pickFields,
  optimizeApiPayload,
} from '@/lib/payloadOptimizer';

describe('API Payload Optimization & Projection Utility (payloadOptimizer)', () => {
  it('recursively strips null and undefined fields while preserving falsy primitives', () => {
    const raw = {
      id: 'cust-1',
      name: 'Aarav',
      email: null,
      notes: undefined,
      balance: 0,
      active: false,
      nested: {
        address: null,
        city: 'Bengaluru',
      },
      items: [{ id: 1, tag: null }],
    };

    const stripped = stripNullishFields(raw);
    expect(stripped).toEqual({
      id: 'cust-1',
      name: 'Aarav',
      balance: 0,
      active: false,
      nested: {
        city: 'Bengaluru',
      },
      items: [{ id: 1 }],
    });
  });

  it('projects objects to requested keys only via pickFields', () => {
    const customer = {
      id: 'c-1',
      name: 'Priya',
      email: 'priya@example.com',
      phone: '+919876543210',
      notes: 'Long internal notes...',
    };

    const projected = pickFields(customer, ['id', 'name']);
    expect(projected).toEqual({ id: 'c-1', name: 'Priya' });
  });

  it('measures UTF-8 byte savings accurately in optimizeApiPayload', () => {
    const raw = {
      id: 'inv-1',
      subtotal: 10000,
      notes: null,
      terms: null,
      description: null,
      metadata: null,
    };

    const report = optimizeApiPayload(raw);
    expect(report.originalBytes).toBe(measureJsonBytes(raw));
    expect(report.optimizedBytes).toBeLessThan(report.originalBytes);
    expect(report.savedBytes).toBeGreaterThan(0);
    expect(report.savingsPercent).toBeGreaterThan(0);
  });
});
