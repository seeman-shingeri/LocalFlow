import { describe, it, expect, beforeEach } from 'vitest';
import { z } from 'zod';
import { localDb } from '@/lib/localStorageDb';
import { customerService } from '@/services/customerService';
import { invoiceService } from '@/services/invoiceService';
import { paymentService } from '@/services/paymentService';
import { analyticsService } from '@/services/analyticsService';

const CustomerContract = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: z.enum(['lead', 'active', 'archived']),
  created_at: z.string(),
  updated_at: z.string(),
});

const InvoiceContract = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  customer_id: z.string().min(1),
  invoice_number: z.string().regex(/^INV-\d{4}-\d+$/),
  issue_date: z.string(),
  due_date: z.string(),
  subtotal: z.number().nonnegative(),
  tax_rate: z.number().nonnegative(),
  tax_amount: z.number().nonnegative(),
  total_amount: z.number().nonnegative(),
  paid_amount: z.number().nonnegative(),
  balance_due: z.number().nonnegative(),
  status: z.enum(['draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled']),
});

const PaymentContract = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  invoice_id: z.string().min(1),
  customer_id: z.string().min(1),
  amount: z.number().positive(),
  payment_method: z.enum(['card', 'bank_transfer', 'cash', 'other']),
  payment_date: z.string(),
});

const DashboardMetricsContract = z.object({
  totalCustomers: z.number().nonnegative(),
  newEnquiriesCount: z.number().nonnegative(),
  activeEnquiriesValue: z.number().nonnegative(),
  followUpsDueToday: z.number().nonnegative(),
  overdueFollowUps: z.number().nonnegative(),
  upcomingAppointmentsCount: z.number().nonnegative(),
  totalOutstandingInvoices: z.number().nonnegative(),
  collectedRevenuePeriod: z.number().nonnegative(),
  totalRevenueAllTime: z.number().nonnegative(),
  conversionRate: z.number().nonnegative(),
  recentActivity: z.array(
    z.object({
      id: z.string(),
      type: z.enum(['customer', 'enquiry', 'payment', 'appointment', 'follow_up']),
      title: z.string(),
      subtitle: z.string(),
      timestamp: z.string(),
    })
  ),
  revenueChartData: z.array(z.any()),
});

describe('API Contract Testing Suite (apiContract)', () => {
  const WORKSPACE_ID = 'ws-contract-test';

  beforeEach(() => {
    localDb.resetAll();
  });

  it('validates customerService.create and getAll response contracts', async () => {
    const created = await customerService.create({
      workspace_id: WORKSPACE_ID,
      name: 'Contract Client',
      email: 'contract@example.com',
      phone: '+919876543210',
      address: null,
      notes: null,
      status: 'active',
      source: 'Direct',
      last_contact_date: null,
      next_follow_up_date: null,
    });

    expect(() => CustomerContract.parse(created)).not.toThrow();

    const list = await customerService.getAll(WORKSPACE_ID);
    expect(list.length).toBeGreaterThanOrEqual(1);
    for (const item of list) {
      expect(() => CustomerContract.parse(item)).not.toThrow();
    }
  });

  it('validates invoiceService.create and paymentService.recordPayment response contracts', async () => {
    const customer = await customerService.create({
      workspace_id: WORKSPACE_ID,
      name: 'Billing Client',
      email: null,
      phone: '+919876543211',
      address: null,
      notes: null,
      status: 'active',
      source: 'Website',
      last_contact_date: null,
      next_follow_up_date: null,
    });

    const invNum = await invoiceService.getNextInvoiceNumber(WORKSPACE_ID);
    const invoice = await invoiceService.create({
      workspace_id: WORKSPACE_ID,
      customer_id: customer.id,
      invoice_number: invNum,
      issue_date: '2026-12-01',
      due_date: '2026-12-15',
      tax_rate: 18,
      items: [{ description: 'Stage Lighting', quantity: 1, unit_price: 10000 }],
    });

    expect(() => InvoiceContract.parse(invoice)).not.toThrow();

    const payment = await paymentService.recordPayment({
      workspace_id: WORKSPACE_ID,
      invoice_id: invoice.id,
      customer_id: customer.id,
      amount: 5000,
      payment_method: 'bank_transfer',
      transaction_reference: 'NEFT-9988',
    });

    expect(() => PaymentContract.parse(payment)).not.toThrow();
  });

  it('validates analyticsService.getDashboardMetrics response contract', async () => {
    const metrics = await analyticsService.getDashboardMetrics(WORKSPACE_ID);
    expect(() => DashboardMetricsContract.parse(metrics)).not.toThrow();
  });
});
