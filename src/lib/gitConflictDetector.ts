/**
 * LocalFlow AI — Git Conflict Detection Helper
 *
 * Scans file contents for unresolved Git merge/rebase conflict markers
 * (<<<<<<<, |||||||, =======, >>>>>>>) and predicts branch merge overlaps
 * from changed file lists.
 */

export interface ConflictHunk {
  filePath: string;
  startLine: number;
  separatorLine: number;
  endLine: number;
  oursLabel: string;
  theirsLabel: string;
}

export interface ConflictScanReport {
  hasConflicts: boolean;
  scannedFiles: number;
  conflictedFiles: string[];
  hunks: ConflictHunk[];
}

export interface BranchOverlapReport {
  hasPotentialConflicts: boolean;
  overlappingFiles: string[];
  safeFilesCount: number;
}

/**
 * Scans a map of `{ filePath: fileContent }` for unresolved Git conflict markers.
 */
export function scanFilesForConflictMarkers(
  files: Record<string, string>
): ConflictScanReport {
  const hunks: ConflictHunk[] = [];
  const conflictedFiles = new Set<string>();
  const entries = Object.entries(files);

  for (const [filePath, content] of entries) {
    if (!content) continue;
    const lines = content.split(/\r?\n/);

    let startLine: number | null = null;
    let separatorLine: number | null = null;
    let oursLabel = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNum = i + 1;

      if (/^<{7}\s*(.*)$/.test(line)) {
        startLine = lineNum;
        separatorLine = null;
        oursLabel = line.replace(/^<{7}\s*/, '').trim() || 'HEAD';
      } else if (/^={7}$/.test(line) && startLine !== null) {
        separatorLine = lineNum;
      } else if (/^>{7}\s*(.*)$/.test(line) && startLine !== null && separatorLine !== null) {
        const theirsLabel = line.replace(/^>{7}\s*/, '').trim() || 'incoming';
        hunks.push({
          filePath,
          startLine,
          separatorLine,
          endLine: lineNum,
          oursLabel,
          theirsLabel,
        });
        conflictedFiles.add(filePath);
        startLine = null;
        separatorLine = null;
        oursLabel = '';
      }
    }
  }

  return {
    hasConflicts: hunks.length > 0,
    scannedFiles: entries.length,
    conflictedFiles: Array.from(conflictedFiles).sort(),
    hunks,
  };
}

/**
 * Detects overlapping file modifications between two branches to predict merge conflicts.
 */
export function detectOverlappingBranchEdits(
  currentBranchFiles: string[],
  targetBranchFiles: string[]
): BranchOverlapReport {
  const normalize = (p: string) => p.replace(/\\/g, '/').trim();
  const currentSet = new Set(currentBranchFiles.map(normalize).filter(Boolean));
  const targetSet = new Set(targetBranchFiles.map(normalize).filter(Boolean));

  const overlappingFiles: string[] = [];
  for (const file of currentSet) {
    if (targetSet.has(file)) {
      overlappingFiles.push(file);
    }
  }

  overlappingFiles.sort();
  const totalUnique = new Set([...currentSet, ...targetSet]).size;

  return {
    hasPotentialConflicts: overlappingFiles.length > 0,
    overlappingFiles,
    safeFilesCount: totalUnique - overlappingFiles.length,
  };
}
