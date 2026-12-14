/**
 * LocalFlow AI — Automated Backup Recovery Drill & Restore Verifier
 *
 * Executes non-destructive sandbox restore drills from backup manifests and JSON payloads,
 * verifying checksum integrity, record count parity, relational consistency, and RTO latency.
 */

import { BackupManifest, verifyBackupIntegrity } from './backupStrategy';
import { auditDataIntegrity, IntegrityAuditDataset } from './dataIntegrity';

export interface RecoveryDrillReport {
  drillId: string;
  snapshotId: string;
  executedAt: string;
  checksumVerified: boolean;
  recordCountMatched: boolean;
  integrityHealthy: boolean;
  passed: boolean;
  rtoDurationMs: number;
  restoredCounts: Record<string, number>;
  errors: string[];
}

/**
 * Runs an isolated, non-destructive backup restore drill on a manifest + JSON payload.
 */
export function runBackupRecoveryDrill(
  manifest: BackupManifest,
  payloadJson: string
): RecoveryDrillReport {
  const start = performance.now();
  const errors: string[] = [];
  const restoredCounts: Record<string, number> = {};

  // 1. Verify cryptographic checksum
  const checksumVerified = verifyBackupIntegrity(manifest, payloadJson);
  if (!checksumVerified) {
    errors.push('Backup payload checksum mismatch; snapshot may be corrupted or tampered.');
  }

  let parsedTables: Record<string, unknown[]> = {};
  let recordCountMatched = false;
  let integrityHealthy = false;

  if (checksumVerified) {
    try {
      const parsed = JSON.parse(payloadJson) as {
        workspaceId?: string;
        tables?: Record<string, unknown[]>;
      };

      parsedTables = parsed.tables || {};

      // 2. Verify record counts match manifest
      recordCountMatched = true;
      for (const [table, expectedCount] of Object.entries(manifest.recordCounts)) {
        const actualCount = Array.isArray(parsedTables[table]) ? parsedTables[table].length : 0;
        restoredCounts[table] = actualCount;
        if (actualCount !== expectedCount) {
          recordCountMatched = false;
          errors.push(
            `Record count mismatch for table "${table}": expected ${expectedCount}, restored ${actualCount}.`
          );
        }
      }

      // 3. Run relational integrity check if core CRM tables are present
      const dataset: IntegrityAuditDataset = {
        customers: (parsedTables.customers as IntegrityAuditDataset['customers']) || [],
        invoices: (parsedTables.invoices as IntegrityAuditDataset['invoices']) || [],
        payments: (parsedTables.payments as IntegrityAuditDataset['payments']) || [],
        followUps: (parsedTables.followUps as IntegrityAuditDataset['followUps']) || [],
      };

      const integrityReport = auditDataIntegrity(dataset);
      integrityHealthy = integrityReport.isHealthy;
      if (!integrityHealthy) {
        for (const v of integrityReport.violations) {
          errors.push(`Integrity violation [${v.rule}]: ${v.message}`);
        }
      }
    } catch (err) {
      errors.push(
        `Failed to parse backup payload JSON: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const rtoDurationMs = Math.round((performance.now() - start) * 100) / 100;
  const passed = checksumVerified && recordCountMatched && integrityHealthy && errors.length === 0;

  return {
    drillId: `drill-${Date.now().toString(36)}`,
    snapshotId: manifest.snapshotId,
    executedAt: new Date().toISOString(),
    checksumVerified,
    recordCountMatched,
    integrityHealthy,
    passed,
    rtoDurationMs,
    restoredCounts,
    errors,
  };
}
