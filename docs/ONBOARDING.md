# LocalFlow AI — Developer Onboarding Guide

Welcome to **LocalFlow AI**! This guide covers everything a new engineer needs to set up, test, and contribute safely.

## 1. Prerequisites

- **Node.js**: `>= 18.x` (Node 20 LTS recommended)
- **npm**: `>= 9.x`
- **Git**: Configured for `https://github.com/seeman-shingeri/LocalFlow.git`

## 2. Quick Start

```bash
npm install
npm run dev
```

No external credentials are required for local development: when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are omitted, services transparently fall back to `src/lib/localStorageDb.ts`.

To connect to a live Supabase project, copy `.env.example` to `.env` and populate:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

> Never commit `.env` or expose a Supabase `service_role` key in frontend code.

## 3. Core Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start Vite development server |
| `npx tsc --noEmit` | Run strict TypeScript type checking |
| `npm test -- --run` | Run the full Vitest test suite |
| `npx vitest run <file>` | Run a targeted test file |
| `npm run build` | Type-check and build production bundle into `dist/` |
| `npm run preview` | Preview the built production bundle locally |

## 4. Repository Structure

- `src/pages/` — Top-level lazy-loaded route pages (Dashboard, Customers, Enquiries, Follow-Ups, Appointments, Invoices, AI Assistant, Settings)
- `src/components/` — Reusable UI primitives (`ui/`), domain forms/modals, and `common/GlobalErrorBoundary.tsx`
- `src/services/` — Dual-adapter data services (Supabase + `localStorageDb` fallback)
- `src/lib/` — Shared utilities for security, caching, reliability, performance monitoring, and developer maintenance tooling
- `src/types/database.ts` — Strict TypeScript interfaces for database entities
- `src/test/` — Vitest unit, integration, contract, accessibility, visual regression, and schema tests
- `supabase/migrations/` — PostgreSQL schema migrations with Row Level Security (RLS)
- `docs/adr/` — Architecture Decision Records

## 5. Engineering & PR Checklist

1. Preserve `workspace_id` multi-tenant isolation on all queries and mutations (see [ADR-0002](./adr/0002-multi-tenant-rls-isolation.md)).
2. Keep dual-adapter parity between Supabase and `localStorageDb` (see [ADR-0001](./adr/0001-dual-storage-adapter.md)).
3. Run targeted tests and `npx tsc --noEmit` before committing.
4. Use Conventional Commit prefixes (`feat:`, `fix:`, `perf:`, `test:`, `docs:`, `ci:`).
5. Never disable security checks or commit secrets.

## 6. Key Project Trackers

- `PROJECT-NOTES.md` — MVP milestones and 50 enterprise engineering improvements log
- `PROJECT-MAINTENANCE-40.md` — Daily 40-contribution maintenance tracker
