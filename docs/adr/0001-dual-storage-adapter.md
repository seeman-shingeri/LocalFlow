# ADR-0001: Dual Storage Adapter (Supabase + LocalStorage Fallback)

- **Status**: Accepted
- **Date**: 2026-12-22

## Context

LocalFlow AI must run reliably in cloud production backed by Supabase PostgreSQL while also supporting instant local development, offline demos, and deterministic unit/integration testing without requiring external credentials.

## Decision

All data services (`customerService`, `invoiceService`, `paymentService`, `appointmentService`, `followUpService`, `enquiryService`, `inventoryService`) check `isSupabaseConfigured && supabase` and transparently fall back to `src/lib/localStorageDb.ts` when cloud credentials are absent.

## Consequences

- **Positive**: Zero-setup local development, fast deterministic Vitest runs, resilient demo mode.
- **Negative**: Service methods must maintain parity between Supabase query branches and `localStorageDb` branches (mitigated by API contract and regression tests).
