/**
 * LocalFlow AI — Feature Flag Cleanup & Staleness Auditor
 *
 * Identifies stale, fully rolled out, permanently disabled, or unreferenced
 * feature flags to reduce branching debt and simplify code maintenance.
 */

import type { FeatureFlagDefinition } from './featureFlags';

export interface ManagedFeatureFlag extends FeatureFlagDefinition {
  createdAt?: string;
  lastModifiedAt?: string;
  owner?: string;
}

export type FlagCleanupReason =
  | 'fully_rolled_out'
  | 'stale_disabled'
  | 'unreferenced';

export interface FlagCleanupCandidate {
  key: string;
  reasons: FlagCleanupReason[];
  owner?: string;
  recommendation: string;
}

export interface FlagCleanupReport {
  totalFlags: number;
  activeCount: number;
  cleanupCandidates: FlagCleanupCandidate[];
}

/**
 * Evaluates registered feature flags to find cleanup candidates.
 */
export function auditFeatureFlagsForCleanup(
  flags: ManagedFeatureFlag[],
  referencedFlagKeys: string[],
  options: {
    maxStaleDays?: number;
    referenceDate?: Date;
  } = {}
): FlagCleanupReport {
  const { maxStaleDays = 90, referenceDate = new Date() } = options;
  const refSet = new Set(referencedFlagKeys);
  const cleanupCandidates: FlagCleanupCandidate[] = [];

  for (const flag of flags) {
    const reasons: FlagCleanupReason[] = [];

    const hasRestrictions =
      Boolean(flag.requiredPlan) ||
      Boolean(flag.allowedWorkspaces && flag.allowedWorkspaces.length > 0);
    const isFullRollout =
      flag.enabled &&
      !hasRestrictions &&
      (flag.rolloutPercentage === undefined || flag.rolloutPercentage >= 100);

    const lastDateStr = flag.lastModifiedAt || flag.createdAt;
    let ageDays = 0;
    if (lastDateStr) {
      const ms = new Date(lastDateStr).getTime();
      if (!Number.isNaN(ms)) {
        ageDays = Math.max(0, Math.floor((referenceDate.getTime() - ms) / (1000 * 60 * 60 * 24)));
      }
    }

    if (isFullRollout && ageDays >= maxStaleDays) {
      reasons.push('fully_rolled_out');
    }

    if (!flag.enabled && ageDays >= maxStaleDays) {
      reasons.push('stale_disabled');
    }

    if (!refSet.has(flag.key)) {
      reasons.push('unreferenced');
    }

    if (reasons.length > 0) {
      let recommendation = `Remove flag "${flag.key}"`;
      if (reasons.includes('fully_rolled_out')) {
        recommendation = `Inline enabled code path and remove flag "${flag.key}".`;
      } else if (reasons.includes('stale_disabled')) {
        recommendation = `Delete dead disabled branch and unregister flag "${flag.key}".`;
      } else if (reasons.includes('unreferenced')) {
        recommendation = `Remove unused flag registration "${flag.key}".`;
      }

      cleanupCandidates.push({
        key: flag.key,
        reasons,
        owner: flag.owner,
        recommendation,
      });
    }
  }

  return {
    totalFlags: flags.length,
    activeCount: flags.length - cleanupCandidates.length,
    cleanupCandidates,
  };
}
