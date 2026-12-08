import { describe, it, expect } from 'vitest';
import {
  scanFilesForConflictMarkers,
  detectOverlappingBranchEdits,
} from '@/lib/gitConflictDetector';

describe('Git Conflict Detection Helper (gitConflictDetector)', () => {
  it('detects unresolved Git merge conflict markers with exact line numbers and labels', () => {
    const conflictedFile = [
      'export const taxRate = 18;',
      '<<<<<<< HEAD',
      'export const currency = "INR";',
      '=======',
      'export const currency = "USD";',
      '>>>>>>> feature/multi-currency',
      'export const active = true;',
    ].join('\n');

    const report = scanFilesForConflictMarkers({
      'src/lib/config.ts': conflictedFile,
      'src/lib/clean.ts': 'export const ok = true;',
    });

    expect(report.hasConflicts).toBe(true);
    expect(report.scannedFiles).toBe(2);
    expect(report.conflictedFiles).toEqual(['src/lib/config.ts']);
    expect(report.hunks).toHaveLength(1);
    expect(report.hunks[0]).toEqual({
      filePath: 'src/lib/config.ts',
      startLine: 2,
      separatorLine: 4,
      endLine: 6,
      oursLabel: 'HEAD',
      theirsLabel: 'feature/multi-currency',
    });
  });

  it('reports zero conflicts for clean source files', () => {
    const report = scanFilesForConflictMarkers({
      'src/App.tsx': 'export function App() { return null; }',
    });

    expect(report.hasConflicts).toBe(false);
    expect(report.conflictedFiles).toEqual([]);
    expect(report.hunks).toEqual([]);
  });

  it('predicts potential merge conflicts from overlapping branch edits', () => {
    const overlap = detectOverlappingBranchEdits(
      ['src/services/invoiceService.ts', 'src/lib/utils.ts'],
      ['src\\lib\\utils.ts', 'src/pages/DashboardPage.tsx']
    );

    expect(overlap.hasPotentialConflicts).toBe(true);
    expect(overlap.overlappingFiles).toEqual(['src/lib/utils.ts']);
    expect(overlap.safeFilesCount).toBe(2);
  });
});
