/**
 * LocalFlow AI — API Timeout Management & SLA Budget Enforcer
 *
 * Wraps async operations with AbortController-backed timeout budgets,
 * operation-tier SLA presets, and deterministic timer cleanup.
 */

export type TimeoutTier = 'fast_read' | 'mutation' | 'report_export' | 'ai_generation';

export const DEFAULT_TIMEOUT_BUDGETS_MS: Record<TimeoutTier, number> = {
  fast_read: 5000,
  mutation: 10000,
  report_export: 20000,
  ai_generation: 30000,
};

export class ApiTimeoutError extends Error {
  public readonly operationName: string;
  public readonly timeoutMs: number;

  constructor(operationName: string, timeoutMs: number) {
    super(`Operation "${operationName}" timed out after ${timeoutMs}ms.`);
    this.name = 'ApiTimeoutError';
    this.operationName = operationName;
    this.timeoutMs = timeoutMs;
  }
}

export interface TimeoutOptions {
  timeoutMs?: number;
  tier?: TimeoutTier;
  operationName?: string;
}

/**
 * Executes an async operation with a strict timeout budget and AbortSignal support.
 */
export async function executeWithTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  options: TimeoutOptions = {}
): Promise<T> {
  const {
    tier = 'fast_read',
    timeoutMs = DEFAULT_TIMEOUT_BUDGETS_MS[tier],
    operationName = 'api_request',
  } = options;

  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      controller.abort();
      reject(new ApiTimeoutError(operationName, timeoutMs));
    }, timeoutMs);
  });

  try {
    return await Promise.race([operation(controller.signal), timeoutPromise]);
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

/**
 * Resolves recommended timeout budget in milliseconds for a given SLA tier.
 */
export function getTimeoutBudgetMs(tier: TimeoutTier): number {
  return DEFAULT_TIMEOUT_BUDGETS_MS[tier];
}
