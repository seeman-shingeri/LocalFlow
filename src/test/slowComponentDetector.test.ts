import { describe, it, expect, beforeEach } from 'vitest';
import { SlowComponentDetector } from '@/lib/slowComponentDetector';

describe('Slow React Component Detector (slowComponentDetector)', () => {
  let detector: SlowComponentDetector;

  beforeEach(() => {
    detector = new SlowComponentDetector(16); // 16ms 60fps frame budget
  });

  it('tracks mount and update renders and calculates average/max durations', () => {
    detector.recordRender('CustomerList', 'mount', 10);
    detector.recordRender('CustomerList', 'update', 6);

    const all = detector.getAllComponents();
    expect(all).toHaveLength(1);
    expect(all[0].renderCount).toBe(2);
    expect(all[0].updateCount).toBe(1);
    expect(all[0].avgDurationMs).toBe(8);
    expect(all[0].maxDurationMs).toBe(10);
    expect(all[0].slowRenderCount).toBe(0);
  });

  it('flags components exceeding the 16ms frame budget and sorts slowest first', () => {
    detector.recordRender('FastBadge', 'mount', 2);
    detector.recordRender('InvoiceTable', 'update', 24);
    detector.recordRender('RevenueChart', 'mount', 48);

    const slow = detector.getSlowComponents();
    expect(slow).toHaveLength(2);
    expect(slow[0].componentId).toBe('RevenueChart');
    expect(slow[0].maxDurationMs).toBe(48);
    expect(slow[1].componentId).toBe('InvoiceTable');
    expect(slow[1].slowRenderCount).toBe(1);
  });

  it('clears tracked render metrics via clear()', () => {
    detector.recordRender('Navbar', 'mount', 5);
    expect(detector.getAllComponents()).toHaveLength(1);

    detector.clear();
    expect(detector.getAllComponents()).toHaveLength(0);
  });
});
