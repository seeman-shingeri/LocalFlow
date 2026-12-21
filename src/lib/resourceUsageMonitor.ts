/**
 * LocalFlow AI — Client Resource Usage Monitor
 *
 * Measures localStorage footprint against typical browser quotas (5MB) and
 * reads JS heap usage when supported, flagging warning (>=75%) and critical (>=90%) pressure.
 */

export type ResourcePressureLevel = 'healthy' | 'warning' | 'critical';

export interface StorageUsageReport {
  usedBytes: number;
  quotaBytes: number;
  usagePercent: number;
  keyCount: number;
  level: ResourcePressureLevel;
}

export interface MemoryUsageReport {
  supported: boolean;
  usedHeapBytes?: number;
  totalHeapBytes?: number;
  heapLimitBytes?: number;
  usagePercent?: number;
  level: ResourcePressureLevel;
}

export interface ResourceSnapshot {
  capturedAt: string;
  storage: StorageUsageReport;
  memory: MemoryUsageReport;
  overallLevel: ResourcePressureLevel;
}

const DEFAULT_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024; // 5 MB

export function classifyPressure(usagePercent: number): ResourcePressureLevel {
  if (usagePercent >= 90) return 'critical';
  if (usagePercent >= 75) return 'warning';
  return 'healthy';
}

/**
 * Computes byte usage of all keys and values in a Storage-like object.
 */
export function measureStorageUsage(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'> | undefined = typeof localStorage !== 'undefined'
    ? localStorage
    : undefined,
  quotaBytes: number = DEFAULT_STORAGE_QUOTA_BYTES
): StorageUsageReport {
  if (!storage) {
    return {
      usedBytes: 0,
      quotaBytes,
      usagePercent: 0,
      keyCount: 0,
      level: 'healthy',
    };
  }

  let usedBytes = 0;
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key) continue;
    const value = storage.getItem(key) ?? '';
    // UTF-16 code units occupy 2 bytes each in browser storage accounting
    usedBytes += (key.length + value.length) * 2;
  }

  const safeQuota = Math.max(1, quotaBytes);
  const usagePercent = Math.round((usedBytes / safeQuota) * 10000) / 100;

  return {
    usedBytes,
    quotaBytes: safeQuota,
    usagePercent,
    keyCount: storage.length,
    level: classifyPressure(usagePercent),
  };
}

/**
 * Captures JS heap memory statistics when `performance.memory` is exposed (Chromium).
 */
export function measureMemoryUsage(
  perfMemory?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
  }
): MemoryUsageReport {
  const mem =
    perfMemory ??
    (typeof performance !== 'undefined'
      ? (performance as unknown as {
          memory?: {
            usedJSHeapSize: number;
            totalJSHeapSize: number;
            jsHeapSizeLimit: number;
          };
        }).memory
      : undefined);

  if (!mem || !mem.jsHeapSizeLimit) {
    return { supported: false, level: 'healthy' };
  }

  const usagePercent =
    Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 10000) / 100;

  return {
    supported: true,
    usedHeapBytes: mem.usedJSHeapSize,
    totalHeapBytes: mem.totalJSHeapSize,
    heapLimitBytes: mem.jsHeapSizeLimit,
    usagePercent,
    level: classifyPressure(usagePercent),
  };
}

/**
 * Captures a combined storage + memory snapshot with overall pressure level.
 */
export function captureResourceSnapshot(quotaBytes: number = DEFAULT_STORAGE_QUOTA_BYTES): ResourceSnapshot {
  const storage = measureStorageUsage(undefined, quotaBytes);
  const memory = measureMemoryUsage();

  const rank: Record<ResourcePressureLevel, number> = {
    healthy: 0,
    warning: 1,
    critical: 2,
  };

  const overallLevel =
    rank[storage.level] >= rank[memory.level] ? storage.level : memory.level;

  return {
    capturedAt: new Date().toISOString(),
    storage,
    memory,
    overallLevel,
  };
}
