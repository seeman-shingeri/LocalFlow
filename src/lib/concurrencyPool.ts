/**
 * LocalFlow AI — Bounded Concurrency Worker Pool
 *
 * Executes batched async tasks with a strict concurrency cap to prevent
 * overwhelming browser connection limits or backend rate limits while
 * preserving input result ordering.
 */

export interface ConcurrencyOptions {
  concurrency?: number;
  onProgress?: (completed: number, total: number) => void;
}

export interface BatchSettledSummary<R> {
  results: R[];
  errors: Array<{ index: number; error: unknown }>;
  total: number;
  succeededCount: number;
  failedCount: number;
}

/**
 * Maps an array of items through an async worker with bounded concurrency,
 * preserving result ordering and rejecting on the first error.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<R>,
  options: ConcurrencyOptions = {}
): Promise<R[]> {
  const { concurrency = 4, onProgress } = options;
  const total = items.length;
  if (total === 0) return [];

  const limit = Math.max(1, Math.min(Math.floor(concurrency), total));
  const results = new Array<R>(total);
  let nextIndex = 0;
  let completed = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < total) {
      const currentIndex = nextIndex++;
      results[currentIndex] = await worker(items[currentIndex], currentIndex);
      completed++;
      onProgress?.(completed, total);
    }
  }

  const workers = Array.from({ length: limit }, () => runWorker());
  await Promise.all(workers);
  return results;
}

/**
 * Executes async workers with bounded concurrency and collects all successes
 * and failures without aborting remaining tasks.
 */
export async function mapWithConcurrencySettled<T, R>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<R>,
  options: ConcurrencyOptions = {}
): Promise<BatchSettledSummary<R>> {
  const { concurrency = 4, onProgress } = options;
  const total = items.length;
  if (total === 0) {
    return {
      results: [],
      errors: [],
      total: 0,
      succeededCount: 0,
      failedCount: 0,
    };
  }

  const limit = Math.max(1, Math.min(Math.floor(concurrency), total));
  const results: R[] = [];
  const errors: Array<{ index: number; error: unknown }> = [];
  let nextIndex = 0;
  let completed = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < total) {
      const currentIndex = nextIndex++;
      try {
        const res = await worker(items[currentIndex], currentIndex);
        results.push(res);
      } catch (error) {
        errors.push({ index: currentIndex, error });
      } finally {
        completed++;
        onProgress?.(completed, total);
      }
    }
  }

  const workers = Array.from({ length: limit }, () => runWorker());
  await Promise.all(workers);

  return {
    results,
    errors,
    total,
    succeededCount: results.length,
    failedCount: errors.length,
  };
}
