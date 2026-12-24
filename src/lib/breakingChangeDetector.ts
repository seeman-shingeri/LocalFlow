/**
 * LocalFlow AI — API & Contract Breaking Change Detector
 *
 * Compares previous and next API/service contract snapshots to identify breaking
 * changes (removed endpoints, removed/retyped fields, newly required parameters)
 * and recommends the appropriate SemVer bump.
 */

export interface ContractSnapshot {
  endpoints: Record<
    string,
    {
      requiredParams: string[];
      optionalParams?: string[];
      responseFields: Record<string, string>;
    }
  >;
}

export interface ContractChangeFinding {
  endpoint: string;
  kind:
    | 'endpoint_removed'
    | 'endpoint_added'
    | 'required_param_added'
    | 'optional_param_added'
    | 'response_field_removed'
    | 'response_field_type_changed'
    | 'response_field_added';
  detail: string;
  isBreaking: boolean;
}

export interface BreakingChangeReport {
  hasBreakingChanges: boolean;
  breakingChanges: ContractChangeFinding[];
  nonBreakingChanges: ContractChangeFinding[];
  recommendedBump: 'major' | 'minor' | 'none';
}

/**
 * Diffs two contract snapshots and classifies breaking vs non-breaking changes.
 */
export function detectBreakingChanges(
  before: ContractSnapshot,
  after: ContractSnapshot
): BreakingChangeReport {
  const breakingChanges: ContractChangeFinding[] = [];
  const nonBreakingChanges: ContractChangeFinding[] = [];

  const beforeKeys = Object.keys(before.endpoints);
  const afterKeys = Object.keys(after.endpoints);

  // 1. Removed endpoints
  for (const key of beforeKeys) {
    if (!(key in after.endpoints)) {
      breakingChanges.push({
        endpoint: key,
        kind: 'endpoint_removed',
        detail: `Endpoint "${key}" was removed.`,
        isBreaking: true,
      });
    }
  }

  // 2. Added endpoints
  for (const key of afterKeys) {
    if (!(key in before.endpoints)) {
      nonBreakingChanges.push({
        endpoint: key,
        kind: 'endpoint_added',
        detail: `New endpoint "${key}" was added.`,
        isBreaking: false,
      });
    }
  }

  // 3. Modified endpoints
  for (const key of beforeKeys) {
    if (!(key in after.endpoints)) continue;
    const prev = before.endpoints[key];
    const next = after.endpoints[key];

    const prevReq = new Set(prev.requiredParams);
    const prevOpt = new Set(prev.optionalParams || []);

    for (const param of next.requiredParams) {
      if (!prevReq.has(param)) {
        breakingChanges.push({
          endpoint: key,
          kind: 'required_param_added',
          detail: `New required parameter "${param}" added to "${key}".`,
          isBreaking: true,
        });
      }
    }

    for (const param of next.optionalParams || []) {
      if (!prevOpt.has(param) && !prevReq.has(param)) {
        nonBreakingChanges.push({
          endpoint: key,
          kind: 'optional_param_added',
          detail: `Optional parameter "${param}" added to "${key}".`,
          isBreaking: false,
        });
      }
    }

    for (const [field, prevType] of Object.entries(prev.responseFields)) {
      if (!(field in next.responseFields)) {
        breakingChanges.push({
          endpoint: key,
          kind: 'response_field_removed',
          detail: `Response field "${field}" removed from "${key}".`,
          isBreaking: true,
        });
      } else if (next.responseFields[field] !== prevType) {
        breakingChanges.push({
          endpoint: key,
          kind: 'response_field_type_changed',
          detail: `Response field "${field}" changed type from "${prevType}" to "${next.responseFields[field]}".`,
          isBreaking: true,
        });
      }
    }

    for (const field of Object.keys(next.responseFields)) {
      if (!(field in prev.responseFields)) {
        nonBreakingChanges.push({
          endpoint: key,
          kind: 'response_field_added',
          detail: `Response field "${field}" added to "${key}".`,
          isBreaking: false,
        });
      }
    }
  }

  const hasBreakingChanges = breakingChanges.length > 0;
  const recommendedBump: BreakingChangeReport['recommendedBump'] = hasBreakingChanges
    ? 'major'
    : nonBreakingChanges.length > 0
      ? 'minor'
      : 'none';

  return {
    hasBreakingChanges,
    breakingChanges,
    nonBreakingChanges,
    recommendedBump,
  };
}
