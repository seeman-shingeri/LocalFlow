import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { lintMigrationSql } from '@/lib/migrationSafety';

describe('Database Schema Consistency Tests (schemaConsistency)', () => {
  const schemaPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20250101000000_localflow_schema.sql'
  );
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');

  const expectedTables = [
    'profiles',
    'workspaces',
    'workspace_members',
    'customers',
    'enquiries',
    'follow_ups',
    'appointments',
    'invoices',
    'invoice_items',
    'payments',
    'communication_logs',
    'ai_usage_logs',
  ];

  const tenantScopedTables = [
    'workspace_members',
    'customers',
    'enquiries',
    'follow_ups',
    'appointments',
    'invoices',
    'payments',
    'communication_logs',
    'ai_usage_logs',
  ];

  it('defines all 12 expected core LocalFlow AI tables in SQL migration', () => {
    for (const table of expectedTables) {
      const tableRegex = new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${table}\\b`, 'i');
      expect(schemaSql).toMatch(tableRegex);
    }
  });

  it('enables Row Level Security (RLS) on every single table', () => {
    for (const table of expectedTables) {
      const rlsRegex = new RegExp(`ALTER\\s+TABLE\\s+${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, 'i');
      expect(schemaSql).toMatch(rlsRegex);
    }
  });

  it('enforces workspace_id foreign key isolation on all tenant-scoped tables', () => {
    for (const table of tenantScopedTables) {
      const blockRegex = new RegExp(
        `CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${table}\\s*\\(([\\s\\S]*?)\\);`,
        'i'
      );
      const match = schemaSql.match(blockRegex);
      expect(match).not.toBeNull();
      expect(match![1]).toMatch(/workspace_id\s+UUID\s+NOT\s+NULL\s+REFERENCES\s+workspaces\(id\)/i);
    }
  });

  it('passes production DDL migration safety linter with zero critical hazards', () => {
    const report = lintMigrationSql(schemaSql);
    expect(report.isSafeForProduction).toBe(true);
    expect(report.summary.criticalCount).toBe(0);
  });
});
