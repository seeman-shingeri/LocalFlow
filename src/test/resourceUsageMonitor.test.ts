import { describe, it, expect, beforeEach } from 'vitest';
import {
  classifyPressure,
  measureStorageUsage,
  measureMemoryUsage,
  captureResourceSnapshot,
} from '@/lib/resourceUsageMonitor';

describe('Client Resource Usage Monitor (resourceUsageMonitor)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('classifies usage percentages into healthy, warning, and critical levels', () => {
    expect(classifyPressure(40)).toBe('healthy');
    expect(classifyPressure(75)).toBe('warning');
    expect(classifyPressure(92)).toBe('critical');
  });

  it('measures localStorage UTF-16 byte footprint and pressure level', () => {
    const store: Record<string, string> = { alpha: '12345' }; // (5 + 5) * 2 = 20 bytes
    const mockStorage = {
      get length() {
        return Object.keys(store).length;
      },
      key: (index: number) => Object.keys(store)[index] ?? null,
      getItem: (key: string) => store[key] ?? null,
    };

    const report = measureStorageUsage(mockStorage, 25); // 20 / 25 = 80% -> warning

    expect(report.keyCount).toBe(1);
    expect(report.usedBytes).toBe(20);
    expect(report.usagePercent).toBe(80);
    expect(report.level).toBe('warning');
  });

  it('evaluates memory pressure when performance.memory metrics are supplied', () => {
    const highMem = measureMemoryUsage({
      usedJSHeapSize: 95,
      totalJSHeapSize: 100,
      jsHeapSizeLimit: 100,
    });

    expect(highMem.supported).toBe(true);
    expect(highMem.usagePercent).toBe(95);
    expect(highMem.level).toBe('critical');
  });

  it('captures combined storage and memory snapshot safely', () => {
    const snap = captureResourceSnapshot();
    expect(snap.capturedAt).toBeDefined();
    expect(snap.storage).toBeDefined();
    expect(snap.memory).toBeDefined();
    expect(['healthy', 'warning', 'critical']).toContain(snap.overallLevel);
  });
});
