/**
 * LocalFlow AI — Invoice Overdue Reminder Scheduler
 *
 * Computes deterministic reminder send dates and escalation tiers for unpaid
 * invoices (-3d courtesy, +1d gentle, +7d firm, +15d urgent, +30d final)
 * while excluding draft, paid, and cancelled invoices.
 */

import type { InvoiceStatus } from '@/types/database';

export type ReminderTier = 'pre_due' | 'gentle' | 'firm' | 'urgent' | 'final';

export interface ScheduledReminder {
  invoiceId: string;
  invoiceNumber: string;
  offsetDays: number;
  scheduledDate: string; // YYYY-MM-DD
  tier: ReminderTier;
}

export interface SchedulableInvoice {
  id: string;
  invoice_number: string;
  due_date: string; // YYYY-MM-DD or ISO string
  status: InvoiceStatus;
  balance_due: number;
}

const DEFAULT_SCHEDULE: Array<{ offsetDays: number; tier: ReminderTier }> = [
  { offsetDays: -3, tier: 'pre_due' },
  { offsetDays: 1, tier: 'gentle' },
  { offsetDays: 7, tier: 'firm' },
  { offsetDays: 15, tier: 'urgent' },
  { offsetDays: 30, tier: 'final' },
];

const EXCLUDED_STATUSES = new Set<InvoiceStatus>(['draft', 'paid', 'cancelled']);

function addDaysIsoDate(baseDate: string, offsetDays: number): string {
  const d = new Date(baseDate.slice(0, 10) + 'T00:00:00.000Z');
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates scheduled reminder dates for a single invoice.
 */
export function buildReminderScheduleForInvoice(
  invoice: SchedulableInvoice
): ScheduledReminder[] {
  if (EXCLUDED_STATUSES.has(invoice.status) || invoice.balance_due <= 0) {
    return [];
  }

  return DEFAULT_SCHEDULE.map(({ offsetDays, tier }) => ({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoice_number,
    offsetDays,
    scheduledDate: addDaysIsoDate(invoice.due_date, offsetDays),
    tier,
  })).filter((r) => Boolean(r.scheduledDate));
}

/**
 * Filters all scheduled reminders due on or before `asOfDate` (YYYY-MM-DD).
 */
export function getDueReminders(
  invoices: SchedulableInvoice[],
  asOfDate: string
): ScheduledReminder[] {
  const cutoff = asOfDate.slice(0, 10);
  const due: ScheduledReminder[] = [];

  for (const inv of invoices) {
    const schedule = buildReminderScheduleForInvoice(inv);
    for (const r of schedule) {
      if (r.scheduledDate <= cutoff) {
        due.push(r);
      }
    }
  }

  return due.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}
