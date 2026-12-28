import { describe, it, expect } from 'vitest';
import {
  buildReminderScheduleForInvoice,
  getDueReminders,
} from '@/lib/overdueScheduler';

describe('Invoice Overdue Reminder Scheduler (overdueScheduler)', () => {
  it('builds 5 escalation reminder dates relative to due_date for unpaid invoices', () => {
    const schedule = buildReminderScheduleForInvoice({
      id: 'inv-1',
      invoice_number: 'INV-2026-001',
      due_date: '2026-12-10',
      status: 'sent',
      balance_due: 15000,
    });

    expect(schedule).toHaveLength(5);
    expect(schedule.map((s) => `${s.tier}:${s.scheduledDate}`)).toEqual([
      'pre_due:2026-12-07',
      'gentle:2026-12-11',
      'firm:2026-12-17',
      'urgent:2026-12-25',
      'final:2027-01-09',
    ]);
  });

  it('skips draft, paid, cancelled, and zero-balance invoices', () => {
    const base = { id: 'i', invoice_number: 'INV-1', due_date: '2026-12-10' };

    expect(buildReminderScheduleForInvoice({ ...base, status: 'draft', balance_due: 100 })).toEqual([]);
    expect(buildReminderScheduleForInvoice({ ...base, status: 'paid', balance_due: 0 })).toEqual([]);
    expect(buildReminderScheduleForInvoice({ ...base, status: 'cancelled', balance_due: 100 })).toEqual([]);
    expect(buildReminderScheduleForInvoice({ ...base, status: 'partial', balance_due: 0 })).toEqual([]);
  });

  it('returns only reminders due on or before the cutoff date', () => {
    const due = getDueReminders(
      [
        {
          id: 'inv-2',
          invoice_number: 'INV-2026-002',
          due_date: '2026-12-10',
          status: 'overdue',
          balance_due: 5000,
        },
      ],
      '2026-12-17'
    );

    expect(due.map((r) => r.tier)).toEqual(['pre_due', 'gentle', 'firm']);
  });
});
