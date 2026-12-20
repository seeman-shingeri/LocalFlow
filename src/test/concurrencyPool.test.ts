import { describe, it, expect, vi } from 'vitest';
import {
  mapWithConcurrency,
  mapWithConcurrencySettled,
} from '@/lib/concurrencyPool';

describe('Bounded Concurrency Worker Pool (concurrencyPool)', () => {
  it('enforces maximum concurrency limit and preserves result ordering', async () => {
    let active = 0;
    let peakActive = 0;
    const progress = vi.fn();

    const inputs = [1, 2, 3, 4, 5, 6];
    const results = await mapWithConcurrency(
      inputs,
      async (n) => {
        active++;
        peakActive = Math.max(peakActive, active);
        await new Promise((r) => setTimeout(r, (7 - n) * 5));
        active--;
        return n * 10;
      },
      { concurrency: 2, onProgress: progress }
    );

    expect(peakActive).toBeLessThanOrEqual(2);
    expect(results).toEqual([10, 20, 30, 40, 50, 60]);
    expect(progress).toHaveBeenCalledTimes(6);
    expect(progress).toHaveBeenLastCalledWith(6, 6);
  });

  it('returns empty array for empty input list', async () => {
    const results = await mapWithConcurrency([], async (n: number) => n * 2);
    expect(results).toEqual([]);
  });

  it('collects both successes and errors in mapWithConcurrencySettled without aborting', async () => {
    const summary = await mapWithConcurrencySettled(
      [1, 2, 3, 4],
      async (n) => {
        if (n === 2) throw new Error('Item 2 failed');
        return n * 100;
      },
      { concurrency: 2 }
    );

    expect(summary.total).toBe(4);
    expect(summary.succeededCount).toBe(3);
    expect(summary.failedCount).toBe(1);
    expect(summary.errors[0].index).toBe(1);
    expect(summary.results.sort((a, b) => a - b)).toEqual([100, 300, 400]);
  });
});
