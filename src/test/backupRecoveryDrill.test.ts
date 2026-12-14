import { describe, it, expect } from 'vitest';
import { generateBackupManifest } from '@/lib/backupStrategy';
import { runBackupRecoveryDrill } from '@/lib/backupRecoveryDrill';

describe('Automated Backup Recovery Drill (backupRecoveryDrill)', () => {
  it('passes non-destructive restore drill for valid, relationally consistent backup', () => {
    const tables = {
      customers: [{ id: 'cust-1', workspace_id: 'ws-1', name: 'Priya Events' }],
      invoices: [
        {
          id: 'inv-1',
          workspace_id: 'ws-1',
          customer_id: 'cust-1',
          subtotal: 5000,
          total_amount: 5000,
        },
      ],
      payments: [
        {
          id: 'pay-1',
          workspace_id: 'ws-1',
          invoice_id: 'inv-1',
          customer_id: 'cust-1',
          amount: 5000,
        },
      ],
    };

    const { manifest, payloadJson } = generateBackupManifest('ws-1', tables);
    const drill = runBackupRecoveryDrill(manifest, payloadJson);

    expect(drill.passed).toBe(true);
    expect(drill.checksumVerified).toBe(true);
    expect(drill.recordCountMatched).toBe(true);
    expect(drill.integrityHealthy).toBe(true);
    expect(drill.restoredCounts).toEqual({ customers: 1, invoices: 1, payments: 1 });
    expect(drill.rtoDurationMs).toBeGreaterThanOrEqual(0);
    expect(drill.errors).toEqual([]);
  });

  it('fails drill immediately when backup payload checksum is corrupted', () => {
    const { manifest } = generateBackupManifest('ws-1', { customers: [{ id: 'c1', workspace_id: 'ws-1' }] });
    const corruptedPayload = JSON.stringify({ workspaceId: 'ws-1', tables: { customers: [] } });

    const drill = runBackupRecoveryDrill(manifest, corruptedPayload);

    expect(drill.passed).toBe(false);
    expect(drill.checksumVerified).toBe(false);
    expect(drill.errors[0]).toContain('checksum mismatch');
  });

  it('fails drill when restored data contains orphaned relational references', () => {
    const { manifest, payloadJson } = generateBackupManifest('ws-1', {
      customers: [],
      invoices: [
        {
          id: 'inv-orphan',
          workspace_id: 'ws-1',
          customer_id: 'missing-cust',
          subtotal: 1000,
          total_amount: 1000,
        },
      ],
      payments: [],
    });

    const drill = runBackupRecoveryDrill(manifest, payloadJson);

    expect(drill.checksumVerified).toBe(true);
    expect(drill.recordCountMatched).toBe(true);
    expect(drill.integrityHealthy).toBe(false);
    expect(drill.passed).toBe(false);
    expect(drill.errors.some((e) => e.includes('FOREIGN_KEY_ORPHAN'))).toBe(true);
  });
});
