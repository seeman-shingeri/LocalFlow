/**
 * LocalFlow AI — CSV Customer Import Row Validator
 *
 * Validates mapped CSV customer rows prior to import: enforces required names,
 * checks email/phone formatting, detects in-file duplicates, and separates
 * clean rows from line-numbered error reports.
 */

export interface CsvCustomerRow {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  source?: string;
}

export interface CsvRowError {
  rowNumber: number; // 1-based data row (excluding header)
  field: string;
  message: string;
}

export interface CsvImportValidationReport {
  totalRows: number;
  validRows: CsvCustomerRow[];
  invalidRowNumbers: number[];
  errors: CsvRowError[];
  duplicateEmails: string[];
  duplicatePhones: string[];
  isClean: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Validates an array of parsed CSV customer rows and reports errors/duplicates.
 */
export function validateCsvCustomerRows(
  rows: CsvCustomerRow[]
): CsvImportValidationReport {
  const validRows: CsvCustomerRow[] = [];
  const invalidSet = new Set<number>();
  const errors: CsvRowError[] = [];

  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();
  const duplicateEmails = new Set<string>();
  const duplicatePhones = new Set<string>();

  rows.forEach((raw, idx) => {
    const rowNumber = idx + 1;
    let rowValid = true;

    const name = raw.name?.trim() || '';
    const email = raw.email?.trim() || '';
    const phone = raw.phone?.trim() || '';

    if (!name) {
      rowValid = false;
      errors.push({ rowNumber, field: 'name', message: 'Customer name is required.' });
    }

    if (email) {
      if (!EMAIL_REGEX.test(email)) {
        rowValid = false;
        errors.push({ rowNumber, field: 'email', message: `Invalid email format: "${email}".` });
      } else {
        const lower = email.toLowerCase();
        if (seenEmails.has(lower)) {
          rowValid = false;
          duplicateEmails.add(lower);
          errors.push({ rowNumber, field: 'email', message: `Duplicate email in CSV: "${email}".` });
        } else {
          seenEmails.add(lower);
        }
      }
    }

    if (phone) {
      const digits = normalizePhoneDigits(phone);
      if (digits.length < 7 || digits.length > 15) {
        rowValid = false;
        errors.push({ rowNumber, field: 'phone', message: `Invalid phone number: "${phone}".` });
      } else if (seenPhones.has(digits)) {
        rowValid = false;
        duplicatePhones.add(digits);
        errors.push({ rowNumber, field: 'phone', message: `Duplicate phone number in CSV: "${phone}".` });
      } else {
        seenPhones.add(digits);
      }
    }

    if (rowValid) {
      validRows.push({
        ...raw,
        name,
        ...(email ? { email } : {}),
        ...(phone ? { phone } : {}),
      });
    } else {
      invalidSet.add(rowNumber);
    }
  });

  return {
    totalRows: rows.length,
    validRows,
    invalidRowNumbers: Array.from(invalidSet).sort((a, b) => a - b),
    errors,
    duplicateEmails: Array.from(duplicateEmails).sort(),
    duplicatePhones: Array.from(duplicatePhones).sort(),
    isClean: errors.length === 0,
  };
}
