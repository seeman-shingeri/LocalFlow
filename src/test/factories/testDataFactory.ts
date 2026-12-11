/**
 * LocalFlow AI — Deterministic Test Data Factory
 *
 * Generates strongly-typed, collision-free mock entities matching `src/types/database.ts`
 * for unit, integration, and regression tests with partial override support.
 */

import type {
  Appointment,
  Customer,
  Enquiry,
  FollowUp,
  InventoryItem,
  Invoice,
  Payment,
} from '@/types/database';

let sequence = 0;

function nextSeq(): number {
  sequence += 1;
  return sequence;
}

export function resetFactorySequence(): void {
  sequence = 0;
}

export function buildCustomer(overrides: Partial<Customer> = {}): Customer {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `cust-test-${n}`,
    workspace_id: 'ws-test-1',
    name: `Test Customer ${n}`,
    email: `customer${n}@example.com`,
    phone: `+91987654${String(1000 + n).slice(-4)}`,
    address: 'Bengaluru, KA',
    notes: null,
    source: 'Direct',
    status: 'active',
    last_contact_date: null,
    next_follow_up_date: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

export function buildEnquiry(overrides: Partial<Enquiry> = {}): Enquiry {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `enq-test-${n}`,
    workspace_id: 'ws-test-1',
    customer_id: `cust-test-${n}`,
    title: `Event Rental Enquiry ${n}`,
    service_type: 'Shamiyana & Decor',
    estimated_value: 25000,
    status: 'new',
    priority: 'medium',
    notes: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

export function buildFollowUp(overrides: Partial<FollowUp> = {}): FollowUp {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `fu-test-${n}`,
    workspace_id: 'ws-test-1',
    customer_id: `cust-test-${n}`,
    enquiry_id: null,
    title: `Follow up call ${n}`,
    due_date: '2026-12-15',
    status: 'pending',
    priority: 'medium',
    notes: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

export function buildAppointment(overrides: Partial<Appointment> = {}): Appointment {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `apt-test-${n}`,
    workspace_id: 'ws-test-1',
    customer_id: `cust-test-${n}`,
    title: `Site Visit ${n}`,
    start_time: '2026-12-20T10:00:00.000Z',
    end_time: '2026-12-20T11:00:00.000Z',
    duration_minutes: 60,
    status: 'scheduled',
    location: 'Client Venue',
    notes: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

export function buildInvoice(overrides: Partial<Invoice> = {}): Invoice {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `inv-test-${n}`,
    workspace_id: 'ws-test-1',
    customer_id: `cust-test-${n}`,
    invoice_number: `INV-2026-${String(n).padStart(3, '0')}`,
    issue_date: '2026-12-01',
    due_date: '2026-12-15',
    subtotal: 10000,
    tax_rate: 18,
    tax_amount: 1800,
    total_amount: 11800,
    paid_amount: 0,
    balance_due: 11800,
    status: 'sent',
    notes: null,
    terms: 'Net 14',
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

export function buildPayment(overrides: Partial<Payment> = {}): Payment {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `pay-test-${n}`,
    workspace_id: 'ws-test-1',
    invoice_id: `inv-test-${n}`,
    customer_id: `cust-test-${n}`,
    amount: 5000,
    payment_date: '2026-12-05',
    payment_method: 'bank_transfer',
    transaction_reference: `TXN-${n}`,
    notes: null,
    created_at: now,
    ...overrides,
  };
}

export function buildInventoryItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  const n = nextSeq();
  const now = '2026-12-01T10:00:00.000Z';
  return {
    id: `item-test-${n}`,
    workspace_id: 'ws-test-1',
    name: `German Hanger Tent ${n}`,
    category: 'Tents',
    sku: `SKU-${String(n).padStart(4, '0')}`,
    total_quantity: 20,
    available_quantity: 15,
    reserved_quantity: 5,
    min_stock_level: 5,
    rental_rate_per_day: 2500,
    unit: 'unit',
    location: 'Warehouse A',
    notes: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}
