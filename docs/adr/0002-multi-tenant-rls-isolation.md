# ADR-0002: Strict Multi-Tenant Isolation via `workspace_id` & RLS

- **Status**: Accepted
- **Date**: 2026-12-22

## Context

LocalFlow AI serves multiple independent local businesses from shared database tables. Any cross-tenant data leak between workspaces would be a critical security and compliance failure.

## Decision

Every tenant-scoped table (`workspace_members`, `customers`, `enquiries`, `follow_ups`, `appointments`, `invoices`, `payments`, `communication_logs`, `ai_usage_logs`) carries a mandatory `workspace_id UUID NOT NULL REFERENCES workspaces(id)` column with PostgreSQL Row Level Security (RLS) enabled. Application services must always filter reads and scope writes by `workspace_id`.

## Consequences

- **Positive**: Defense-in-depth isolation enforced both at the database engine (RLS) and service layer.
- **Negative**: Queries require explicit `workspace_id` propagation and composite indexes (monitored by `schemaConsistency.test.ts`, `permissionBoundary.test.ts`, and `dbIndexAudit.ts`).
