import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  executeWithTimeout,
  ApiTimeoutError,
  getTimeoutBudgetMs,
} from '@/lib/timeoutManager';

describe('API Timeout Management & SLA Budget Enforcer (timeoutManager)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves cleanly when operation finishes within timeout budget', async () => {
    const op = async (signal: AbortSignal) => {
      expect(signal.aborted).toBe(false);
      return { ok: true };
    };

    const result = await executeWithTimeout(op, {
      timeoutMs: 1000,
      operationName: 'customers.list',
    });

    expect(result).toEqual({ ok: true });
  });

  it('aborts signal and throws ApiTimeoutError when operation exceeds timeout budget', async () => {
    let capturedSignal: AbortSignal | undefined;

    const hangingOp = (signal: AbortSignal) => {
      capturedSignal = signal;
      return new Promise<string>(() => {
        // Never resolves
      });
    };

    const promise = executeWithTimeout(hangingOp, {
      timeoutMs: 500,
      operationName: 'analytics.export',
    });

    const expectation = expect(promise).rejects.toThrow(ApiTimeoutError);
    await vi.advanceTimersByTimeAsync(500);
    await expectation;

    expect(capturedSignal?.aborted).toBe(true);
  });

  it('exposes SLA timeout budgets for all operation tiers', () => {
    expect(getTimeoutBudgetMs('fast_read')).toBe(5000);
    expect(getTimeoutBudgetMs('mutation')).toBe(10000);
    expect(getTimeoutBudgetMs('report_export')).toBe(20000);
    expect(getTimeoutBudgetMs('ai_generation')).toBe(30000);
  });
});
