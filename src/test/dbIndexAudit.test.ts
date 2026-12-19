import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseSqlIndexes, auditSqlIndexes } from '@/lib/dbIndexAudit';

describe('Database Index Audit & Redundancy Analyzer (dbIndexAudit)', () => {
  it('parses unique, concurrent, and composite PostgreSQL indexes accurately', () => {
    const sql = `
      CREATE INDEX IF NOT EXISTS idx_customers_ws ON customers(workspace_id);
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_ws_status ON customers(workspace_id, status);
      CREATE UNIQUE INDEX idx_invoices_num ON invoices(workspace_id, invoice_number);
    `;

    const indexes = parseSqlIndexes(sql);
    expect(indexes).toHaveLength(3);
    expect(indexes[1].isConcurrent).toBe(true);
    expect(indexes[2].isUnique).toBe(true);
    expect(indexes[2].columns).toEqual(['workspace_id', 'invoice_number']);
  });

  it('detects leftmost-prefix redundant indexes and suggests missing CONCURRENTLY indexes', () => {
    const sql = `
      CREATE INDEX IF NOT EXISTS idx_customers_ws ON customers(workspace_id);
      CREATE INDEX IF NOT EXISTS idx_customers_ws_status ON customers(workspace_id, status);
    `;

    const report = auditSqlIndexes(sql, [
      { table: 'customers', columns: ['workspace_id'] },
      { table: 'payments', columns: ['workspace_id', 'payment_date'] },
    ]);

    expect(report.isOptimal).toBe(false);
    expect(report.redundantIndexes).toHaveLength(1);
    expect(report.redundantIndexes[0].index.name).toBe('idx_customers_ws');
    expect(report.redundantIndexes[0].coveredBy).toBe('idx_customers_ws_status');
    expect(report.missingRecommended).toHaveLength(1);
    expect(report.missingRecommended[0].suggestedSql).toContain('CREATE INDEX CONCURRENTLY');
  });

  it('audits the real LocalFlow SQL migration schema and flags prefix redundancy', () => {
    const schemaPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20250101000000_localflow_schema.sql'
    );
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    const report = auditSqlIndexes(schemaSql, [
      { table: 'customers', columns: ['workspace_id'] },
      { table: 'invoices', columns: ['workspace_id', 'status'] },
      { table: 'payments', columns: ['invoice_id'] },
    ]);

    expect(report.totalIndexes).toBe(10);
    expect(report.missingRecommended).toEqual([]);
    // idx_customers_workspace is a leftmost prefix of idx_customers_status
    expect(report.redundantIndexes.some((r) => r.index.name === 'idx_customers_workspace')).toBe(
      true
    );
  });
});
