import { describe, it, expect } from 'vitest';
import { validateCsvCustomerRows } from '@/lib/csvImportValidator';

describe('CSV Customer Import Row Validator (csvImportValidator)', () => {
  it('accepts clean valid rows and trims whitespace', () => {
    const report = validateCsvCustomerRows([
      { name: '  Priya Events  ', email: 'priya@example.com', phone: '+91 98765 43210' },
      { name: 'Aarav Decor', email: 'aarav@example.com', phone: '9988776655' },
    ]);

    expect(report.isClean).toBe(true);
    expect(report.validRows).toHaveLength(2);
    expect(report.validRows[0].name).toBe('Priya Events');
    expect(report.errors).toEqual([]);
  });

  it('flags missing names, invalid email/phone formats, and in-file duplicates', () => {
    const report = validateCsvCustomerRows([
      { name: 'First Client', email: 'dup@example.com', phone: '+919876543210' },
      { name: '', email: 'not-an-email', phone: '123' },
      { name: 'Dup Client', email: 'DUP@example.com', phone: '919876543210' },
    ]);

    expect(report.isClean).toBe(false);
    expect(report.validRows).toHaveLength(1);
    expect(report.invalidRowNumbers).toEqual([2, 3]);
    expect(report.duplicateEmails).toEqual(['dup@example.com']);
    expect(report.duplicatePhones).toEqual(['919876543210']);
    expect(report.errors.some((e) => e.rowNumber === 2 && e.field === 'name')).toBe(true);
    expect(report.errors.some((e) => e.rowNumber === 2 && e.field === 'email')).toBe(true);
    expect(report.errors.some((e) => e.rowNumber === 2 && e.field === 'phone')).toBe(true);
  });
});
