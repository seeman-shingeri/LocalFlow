/**
 * LocalFlow AI — Database Index Audit & Redundancy Analyzer
 *
 * Parses PostgreSQL `CREATE INDEX` DDL statements, identifies missing tenant/FK indexes,
 * flags single-column prefix redundancy, and suggests safe `CONCURRENTLY` index additions.
 */

export interface ParsedIndex {
  name: string;
  table: string;
  columns: string[];
  isUnique: boolean;
  isConcurrent: boolean;
}

export interface IndexAuditReport {
  totalIndexes: number;
  indexes: ParsedIndex[];
  redundantIndexes: Array<{ index: ParsedIndex; coveredBy: string }>;
  missingRecommended: Array<{ table: string; columns: string[]; suggestedSql: string }>;
  isOptimal: boolean;
}

/**
 * Extracts `CREATE [UNIQUE] INDEX [CONCURRENTLY] [IF NOT EXISTS] name ON table(cols)` definitions.
 */
export function parseSqlIndexes(sql: string): ParsedIndex[] {
  const indexes: ParsedIndex[] = [];
  const regex =
    /CREATE\s+(UNIQUE\s+)?INDEX\s+(CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_]+)\s+ON\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)/gi;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(sql)) !== null) {
    const [, uniqueFlag, concurrentFlag, name, table, colsRaw] = match;
    const columns = colsRaw
      .split(',')
      .map((c) => c.trim().split(/\s+/)[0].toLowerCase())
      .filter(Boolean);

    indexes.push({
      name: name.toLowerCase(),
      table: table.toLowerCase(),
      columns,
      isUnique: Boolean(uniqueFlag),
      isConcurrent: Boolean(concurrentFlag),
    });
  }

  return indexes;
}

/**
 * Audits parsed SQL indexes for prefix redundancy and missing recommended indexes.
 */
export function auditSqlIndexes(
  sql: string,
  requiredSpecs: Array<{ table: string; columns: string[] }> = []
): IndexAuditReport {
  const indexes = parseSqlIndexes(sql);
  const redundantIndexes: IndexAuditReport['redundantIndexes'] = [];
  const missingRecommended: IndexAuditReport['missingRecommended'] = [];

  // 1. Detect leftmost-prefix redundant non-unique indexes
  for (let i = 0; i < indexes.length; i++) {
    const a = indexes[i];
    if (a.isUnique) continue;

    for (let j = 0; j < indexes.length; j++) {
      if (i === j) continue;
      const b = indexes[j];
      if (a.table !== b.table || b.columns.length <= a.columns.length) continue;

      const isPrefix = a.columns.every((col, idx) => b.columns[idx] === col);
      if (isPrefix) {
        redundantIndexes.push({ index: a, coveredBy: b.name });
        break;
      }
    }
  }

  // 2. Check required table/column index coverage (exact or leftmost prefix)
  for (const req of requiredSpecs) {
    const reqTable = req.table.toLowerCase();
    const reqCols = req.columns.map((c) => c.toLowerCase());

    const covered = indexes.some(
      (idx) =>
        idx.table === reqTable &&
        idx.columns.length >= reqCols.length &&
        reqCols.every((col, i) => idx.columns[i] === col)
    );

    if (!covered) {
      const idxName = `idx_${reqTable}_${reqCols.join('_')}`;
      missingRecommended.push({
        table: reqTable,
        columns: reqCols,
        suggestedSql: `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${idxName} ON ${reqTable}(${reqCols.join(', ')});`,
      });
    }
  }

  return {
    totalIndexes: indexes.length,
    indexes,
    redundantIndexes,
    missingRecommended,
    isOptimal: redundantIndexes.length === 0 && missingRecommended.length === 0,
  };
}
