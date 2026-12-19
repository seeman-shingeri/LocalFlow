/**
 * LocalFlow AI — API Payload Optimization & Projection Utility
 *
 * Reduces JSON network payload sizes by stripping redundant null/undefined fields,
 * applying explicit field projections, and measuring UTF-8 byte savings.
 */

export interface PayloadOptimizationReport<T> {
  payload: T;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savingsPercent: number;
}

/**
 * Computes UTF-8 byte size of a JSON-serializable value.
 */
export function measureJsonBytes(value: unknown): number {
  const serialized = JSON.stringify(value) ?? '';
  return new TextEncoder().encode(serialized).length;
}

/**
 * Recursively strips `undefined` and `null` object properties to shrink JSON payloads.
 */
export function stripNullishFields<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map((item) => stripNullishFields(item)) as unknown as T;
  }

  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (value === null || value === undefined) continue;
      out[key] = stripNullishFields(value);
    }
    return out as T;
  }

  return input;
}

/**
 * Projects an object (or array of objects) down to only the specified keys.
 */
export function pickFields<T extends Record<string, unknown>, K extends keyof T>(
  record: T,
  keys: readonly K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in record) {
      result[key] = record[key];
    }
  }
  return result;
}

/**
 * Optimizes an API payload by removing nullish fields and returns byte-saving metrics.
 */
export function optimizeApiPayload<T>(input: T): PayloadOptimizationReport<T> {
  const originalBytes = measureJsonBytes(input);
  const optimized = stripNullishFields(input);
  const optimizedBytes = measureJsonBytes(optimized);
  const savedBytes = Math.max(0, originalBytes - optimizedBytes);
  const savingsPercent =
    originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 10000) / 100 : 0;

  return {
    payload: optimized,
    originalBytes,
    optimizedBytes,
    savedBytes,
    savingsPercent,
  };
}
