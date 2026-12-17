/**
 * LocalFlow AI — Slow React Component Render Detector
 *
 * Tracks React Profiler render timings (`mount` vs `update`), flags renders
 * exceeding the 16ms 60fps frame budget, and ranks hot components for optimization.
 */

export type RenderPhase = 'mount' | 'update' | 'nested-update';

export interface ComponentRenderSample {
  componentId: string;
  phase: RenderPhase;
  actualDurationMs: number;
  baseDurationMs: number;
  timestamp: number;
}

export interface ComponentPerfSummary {
  componentId: string;
  renderCount: number;
  slowRenderCount: number;
  avgDurationMs: number;
  maxDurationMs: number;
  updateCount: number;
  lastRenderedAt: number;
}

export class SlowComponentDetector {
  private stats: Map<string, ComponentPerfSummary> = new Map();
  private totalDurationMap: Map<string, number> = new Map();
  private frameBudgetMs: number;

  constructor(frameBudgetMs: number = 16) {
    this.frameBudgetMs = frameBudgetMs;
  }

  /**
   * React <Profiler onRender={...}> compatible callback handler.
   */
  recordRender(
    componentId: string,
    phase: RenderPhase,
    actualDurationMs: number
  ): void {
    const duration = Math.max(0, Math.round(actualDurationMs * 100) / 100);
    const isSlow = duration > this.frameBudgetMs;
    const now = Date.now();

    const prev = this.stats.get(componentId);
    if (!prev) {
      this.totalDurationMap.set(componentId, duration);
      this.stats.set(componentId, {
        componentId,
        renderCount: 1,
        slowRenderCount: isSlow ? 1 : 0,
        avgDurationMs: duration,
        maxDurationMs: duration,
        updateCount: phase === 'update' || phase === 'nested-update' ? 1 : 0,
        lastRenderedAt: now,
      });
      return;
    }

    const newTotal = (this.totalDurationMap.get(componentId) || 0) + duration;
    this.totalDurationMap.set(componentId, newTotal);
    const newCount = prev.renderCount + 1;

    this.stats.set(componentId, {
      componentId,
      renderCount: newCount,
      slowRenderCount: prev.slowRenderCount + (isSlow ? 1 : 0),
      avgDurationMs: Math.round((newTotal / newCount) * 100) / 100,
      maxDurationMs: Math.max(prev.maxDurationMs, duration),
      updateCount:
        prev.updateCount + (phase === 'update' || phase === 'nested-update' ? 1 : 0),
      lastRenderedAt: now,
    });
  }

  /**
   * Returns components that breached the frame budget, sorted by maxDurationMs descending.
   */
  getSlowComponents(): ComponentPerfSummary[] {
    return Array.from(this.stats.values())
      .filter((s) => s.slowRenderCount > 0)
      .sort((a, b) => b.maxDurationMs - a.maxDurationMs);
  }

  /**
   * Returns all tracked component summaries.
   */
  getAllComponents(): ComponentPerfSummary[] {
    return Array.from(this.stats.values()).sort(
      (a, b) => b.avgDurationMs - a.avgDurationMs
    );
  }

  /**
   * Clears recorded render metrics.
   */
  clear(): void {
    this.stats.clear();
    this.totalDurationMap.clear();
  }
}

export const slowComponentDetector = new SlowComponentDetector();
