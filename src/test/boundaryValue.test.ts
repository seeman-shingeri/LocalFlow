import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotals } from '@/lib/utils';
import { calculatePaginationMetadata } from '@/lib/paginationOptimizer';
import { validatePayload, Validators } from '@/lib/apiValidator';
import { formatCompactCurrency } from '@/lib/localizationService';

describe('Boundary Value Testing Suite (boundaryValue)', () => {
  describe('Invoice Totals Boundary Values (calculateInvoiceTotals)', () => {
    it('handles empty line items array and zero tax rate', () => {
      const totals = calculateInvoiceTotals([], 0);
      expect(totals).toEqual({ subtotal: 0, taxAmount: 0, totalAmount: 0 });
    });

    it('handles floating-point precision boundaries (0.1 + 0.2)', () => {
      const totals = calculateInvoiceTotals(
        [
          { quantity: 1, unit_price: 0.1 },
          { quantity: 1, unit_price: 0.2 },
        ],
        18
      );
      expect(totals.subtotal).toBe(0.3);
      expect(totals.taxAmount).toBe(0.05);
      expect(totals.totalAmount).toBe(0.35);
    });

    it('handles 100% tax rate and zero quantity items', () => {
      const totals = calculateInvoiceTotals(
        [{ quantity: 0, unit_price: 5000 }, { quantity: 2, unit_price: 1000 }],
        100
      );
      expect(totals.subtotal).toBe(2000);
      expect(totals.taxAmount).toBe(2000);
      expect(totals.totalAmount).toBe(4000);
    });
  });

  describe('Pagination Metadata Boundary Values (calculatePaginationMetadata)', () => {
    it('clamps zero/negative totalItems and invalid page numbers safely', () => {
      const zeroItems = calculatePaginationMetadata(0, 1, 20);
      expect(zeroItems.totalPages).toBe(1);
      expect(zeroItems.page).toBe(1);
      expect(zeroItems.hasNextPage).toBe(false);
      expect(zeroItems.hasPrevPage).toBe(false);

      const negativePage = calculatePaginationMetadata(50, -3, 0);
      expect(negativePage.page).toBe(1);
      expect(negativePage.pageSize).toBe(1); // clamped to min 1

      const overflowPage = calculatePaginationMetadata(50, 999, 20);
      expect(overflowPage.page).toBe(3);
      expect(overflowPage.hasNextPage).toBe(false);
      expect(overflowPage.startIndex).toBe(40);
      expect(overflowPage.endIndex).toBe(50);
    });
  });

  describe('API Payload Validation Boundary Values (validatePayload)', () => {
    const schema = {
      code: Validators.string({ required: true, min: 3, max: 5 }),
      amount: Validators.number({ required: true, min: 0, max: 1000 }),
    };

    it('accepts exact min and max boundary values', () => {
      const minRes = validatePayload({ code: 'ABC', amount: 0 }, schema);
      expect(minRes.isValid).toBe(true);

      const maxRes = validatePayload({ code: 'ABCDE', amount: 1000 }, schema);
      expect(maxRes.isValid).toBe(true);
    });

    it('rejects off-by-one below min and above max values, plus NaN', () => {
      const belowMin = validatePayload({ code: 'AB', amount: -1 }, schema);
      expect(belowMin.isValid).toBe(false);
      expect(belowMin.errors.code).toContain('at least 3');
      expect(belowMin.errors.amount).toContain('at least 0');

      const aboveMax = validatePayload({ code: 'ABCDEF', amount: 1001 }, schema);
      expect(aboveMax.isValid).toBe(false);
      expect(aboveMax.errors.code).toContain('not exceed 5');
      expect(aboveMax.errors.amount).toContain('not exceed 1000');

      const nanValue = validatePayload({ code: 'ABC', amount: NaN }, schema);
      expect(nanValue.isValid).toBe(false);
    });
  });

  describe('Currency Formatting Boundary Values (formatCompactCurrency)', () => {
    it('handles threshold transitions at 999 -> 1000 -> 100000 -> 10000000', () => {
      expect(formatCompactCurrency(0)).toBe('₹0');
      expect(formatCompactCurrency(999)).toBe('₹999');
      expect(formatCompactCurrency(1000)).toBe('₹1k');
      expect(formatCompactCurrency(99999)).toBe('₹100k');
      expect(formatCompactCurrency(100000)).toBe('₹1 L');
      expect(formatCompactCurrency(10000000)).toBe('₹1 Cr');
      expect(formatCompactCurrency(-100000)).toBe('-₹1 L');
    });
  });
});
