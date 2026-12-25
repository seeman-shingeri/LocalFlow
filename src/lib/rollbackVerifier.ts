/**
 * LocalFlow AI — Deployment Rollback Verification Engine
 *
 * Evaluates pre-rollback safety (artifact availability, DB schema backward-compatibility)
 * and post-rollback verification (health check + smoke tests) before declaring recovery.
 */

import type { HealthCheckReport } from './healthChecker';
import type { DeploymentSmokeReport } from './smokeTestRunner';

export interface RollbackPlanInput {
  currentVersion: string;
  targetVersion: string;
  targetArtifactAvailable: boolean;
  schemaBackwardCompatible: boolean;
  appliedDestructiveMigrations?: string[];
}

export interface RollbackPreflightReport {
  safeToRollback: boolean;
  blockers: string[];
  warnings: string[];
}

export interface RollbackVerificationResult {
  verified: boolean;
  targetVersion: string;
  healthStatus: HealthCheckReport['overallStatus'];
  smokeReady: boolean;
  issues: string[];
}

/**
 * Evaluates whether rolling back to `targetVersion` is safe prior to switching traffic.
 */
export function evaluateRollbackPreflight(input: RollbackPlanInput): RollbackPreflightReport {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!input.targetArtifactAvailable) {
    blockers.push(`Rollback artifact for v${input.targetVersion} is missing or unavailable.`);
  }

  if (input.currentVersion === input.targetVersion) {
    blockers.push(`Target rollback version (v${input.targetVersion}) matches current version.`);
  }

  if (!input.schemaBackwardCompatible) {
    blockers.push(
      `Current database schema is not backward-compatible with v${input.targetVersion}.`
    );
  }

  if (input.appliedDestructiveMigrations && input.appliedDestructiveMigrations.length > 0) {
    warnings.push(
      `Destructive migrations were applied since v${input.targetVersion}: ${input.appliedDestructiveMigrations.join(', ')}. Verify data recovery plan.`
    );
  }

  return {
    safeToRollback: blockers.length === 0,
    blockers,
    warnings,
  };
}

/**
 * Confirms post-rollback recovery using composite health and smoke test reports.
 */
export function verifyPostRollbackHealth(
  targetVersion: string,
  healthReport: HealthCheckReport,
  smokeReport: DeploymentSmokeReport
): RollbackVerificationResult {
  const issues: string[] = [];

  if (healthReport.overallStatus !== 'healthy') {
    issues.push(`Post-rollback health status is "${healthReport.overallStatus}".`);
  }

  if (!smokeReport.isReadyForTraffic || smokeReport.failedCount > 0) {
    issues.push(
      `Post-rollback smoke tests failed (${smokeReport.failedCount} of ${smokeReport.totalChecks}).`
    );
  }

  return {
    verified: issues.length === 0,
    targetVersion,
    healthStatus: healthReport.overallStatus,
    smokeReady: smokeReport.isReadyForTraffic,
    issues,
  };
}
