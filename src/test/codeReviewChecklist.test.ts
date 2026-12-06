import { describe, it, expect } from 'vitest';
import { generateCodeReviewChecklist } from '@/lib/codeReviewChecklist';

describe('Code Review Checklist Generator (codeReviewChecklist)', () => {
  it('always includes general quality, typecheck, and secret hygiene checks', () => {
    const checklist = generateCodeReviewChecklist(['README.md']);

    expect(checklist.detectedCategories).toEqual(['general']);
    expect(checklist.items.some((i) => i.id === 'gen-tsc')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'gen-tests')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'gen-secrets')).toBe(true);
  });

  it('adds security and financial checks when payment or auth files are changed', () => {
    const checklist = generateCodeReviewChecklist([
      'src/services/paymentService.ts',
      'src/lib/rlsAudit.ts',
    ]);

    expect(checklist.detectedCategories).toContain('security');
    expect(checklist.detectedCategories).toContain('financial');
    expect(checklist.items.some((i) => i.id === 'fin-idempotency')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'sec-tenant')).toBe(true);
  });

  it('adds UI/a11y and database checks when components and schema files change', () => {
    const checklist = generateCodeReviewChecklist([
      'src/components/invoice/InvoiceFormModal.tsx',
      'supabase/schema.sql',
    ]);

    expect(checklist.detectedCategories).toContain('ui_a11y');
    expect(checklist.detectedCategories).toContain('database');
    expect(checklist.detectedCategories).toContain('financial');
    expect(checklist.markdown).toContain('## Automated Code Review Checklist');
    expect(checklist.markdown).toContain('### UI, Responsiveness & Accessibility');
  });

  it('adds performance checks when vite.config.ts or cache modules change', () => {
    const checklist = generateCodeReviewChecklist(['vite.config.ts']);

    expect(checklist.detectedCategories).toContain('performance');
    expect(checklist.items.some((i) => i.id === 'perf-bundle')).toBe(true);
  });
});
