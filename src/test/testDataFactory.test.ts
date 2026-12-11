import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetFactorySequence,
  buildCustomer,
  buildEnquiry,
  buildFollowUp,
  buildAppointment,
  buildInvoice,
  buildPayment,
  buildInventoryItem,
} from '@/test/factories/testDataFactory';
import { auditDataIntegrity } from '@/lib/dataIntegrity';

describe('Deterministic Test Data Factory (testDataFactory)', () => {
  beforeEach(() => {
    resetFactorySequence();
  });

  it('generates unique sequential IDs and invoice numbers across repeated calls', () => {
    const c1 = buildCustomer();
    const c2 = buildCustomer();
    const inv1 = buildInvoice();

    expect(c1.id).toBe('cust-test-1');
    expect(c2.id).toBe('cust-test-2');
    expect(c1.phone).not.toBe(c2.phone);
    expect(inv1.invoice_number).toBe('INV-2026-003');
  });

  it('supports partial overrides while preserving relational defaults', () => {
    const customer = buildCustomer({ name: 'Custom Event Co', workspace_id: 'ws-custom' });
    const enquiry = buildEnquiry({ customer_id: customer.id, estimated_value: 75000 });
    const followUp = buildFollowUp({ customer_id: customer.id, priority: 'high' });
    const appointment = buildAppointment({ customer_id: customer.id, duration_minutes: 90 });
    const item = buildInventoryItem({ available_quantity: 2 });

    expect(customer.name).toBe('Custom Event Co');
    expect(enquiry.customer_id).toBe(customer.id);
    expect(followUp.priority).toBe('high');
    expect(appointment.duration_minutes).toBe(90);
    expect(item.available_quantity).toBe(2);
  });

  it('produces relationally consistent records passing auditDataIntegrity', () => {
    const customer = buildCustomer({ id: 'c-1', workspace_id: 'ws-1' });
    const invoice = buildInvoice({
      id: 'i-1',
      workspace_id: 'ws-1',
      customer_id: customer.id,
      subtotal: 10000,
      total_amount: 11800,
    });
    const payment = buildPayment({
      workspace_id: 'ws-1',
      invoice_id: invoice.id,
      customer_id: customer.id,
      amount: 5000,
    });

    const integrity = auditDataIntegrity({
      customers: [customer],
      invoices: [invoice],
      payments: [payment],
    });

    expect(integrity.isHealthy).toBe(true);
    expect(integrity.violations).toEqual([]);
  });
});
