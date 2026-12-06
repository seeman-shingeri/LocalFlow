/**
 * LocalFlow AI — Code Review Checklist Generator
 *
 * Generates tailored, risk-aware pull request review checklists based on the
 * modified files and architectural layers touched (security, finance, UI/a11y, DB, performance).
 */

export type ChecklistCategory =
  | 'general'
  | 'security'
  | 'financial'
  | 'database'
  | 'ui_a11y'
  | 'performance';

export interface ReviewChecklistItem {
  id: string;
  category: ChecklistCategory;
  label: string;
  required: boolean;
}

export interface CodeReviewChecklist {
  changedFiles: string[];
  detectedCategories: ChecklistCategory[];
  items: ReviewChecklistItem[];
  markdown: string;
}

const CATEGORY_TITLES: Record<ChecklistCategory, string> = {
  general: 'General Code Quality & Testing',
  security: 'Security & Multi-Tenant Isolation',
  financial: 'Financial & Billing Integrity',
  database: 'Database Schema & Migrations',
  ui_a11y: 'UI, Responsiveness & Accessibility',
  performance: 'Performance & Bundle Budget',
};

/**
 * Generates a structured and Markdown-formatted code review checklist for changed files.
 */
export function generateCodeReviewChecklist(changedFiles: string[]): CodeReviewChecklist {
  const normalized = changedFiles.map((f) => f.replace(/\\/g, '/').trim()).filter(Boolean);
  const categories = new Set<ChecklistCategory>(['general']);
  const items: ReviewChecklistItem[] = [
    {
      id: 'gen-tsc',
      category: 'general',
      label: 'TypeScript static check (`npx tsc --noEmit`) passes with 0 errors',
      required: true,
    },
    {
      id: 'gen-tests',
      category: 'general',
      label: 'Targeted unit/integration tests added and passing',
      required: true,
    },
    {
      id: 'gen-secrets',
      category: 'general',
      label: 'No hardcoded API keys, tokens, or `.env` secrets introduced',
      required: true,
    },
  ];

  const touchesSecurity = normalized.some((f) =>
    /(auth|rls|security|pii|session|sanitizer|supabase)/i.test(f)
  );
  const touchesFinancial = normalized.some((f) =>
    /(invoice|payment|tax|discount|billing|cashFlow)/i.test(f)
  );
  const touchesDatabase = normalized.some((f) =>
    /(supabase\/|migration|schema\.sql|localStorageDb)/i.test(f)
  );
  const touchesUi = normalized.some((f) =>
    /^src\/(components|pages)\//i.test(f)
  );
  const touchesPerf = normalized.some((f) =>
    /(vite\.config|package\.json|bundle|cache|lazyLoader|queryOptimizer)/i.test(f)
  );

  if (touchesSecurity) {
    categories.add('security');
    items.push(
      {
        id: 'sec-tenant',
        category: 'security',
        label: 'Verified strict `workspace_id` tenant isolation on all queries and mutations',
        required: true,
      },
      {
        id: 'sec-pii',
        category: 'security',
        label: 'Confirmed no PII or stack traces leak in client-facing error responses',
        required: true,
      }
    );
  }

  if (touchesFinancial) {
    categories.add('financial');
    items.push(
      {
        id: 'fin-idempotency',
        category: 'financial',
        label: 'Verified idempotency guard protects duplicate payment/invoice submissions',
        required: true,
      },
      {
        id: 'fin-rounding',
        category: 'financial',
        label: 'Checked subtotal, tax, and remaining balance calculations for rounding accuracy',
        required: true,
      }
    );
  }

  if (touchesDatabase) {
    categories.add('database');
    items.push(
      {
        id: 'db-rls',
        category: 'database',
        label: 'Confirmed RLS policies exist for new or modified tables',
        required: true,
      },
      {
        id: 'db-migration',
        category: 'database',
        label: 'Linted SQL DDL for destructive drops or exclusive table locks',
        required: true,
      }
    );
  }

  if (touchesUi) {
    categories.add('ui_a11y');
    items.push(
      {
        id: 'ui-a11y',
        category: 'ui_a11y',
        label: 'Verified keyboard navigation, focus states, and ARIA labels on interactive controls',
        required: true,
      },
      {
        id: 'ui-responsive',
        category: 'ui_a11y',
        label: 'Checked responsive layout on mobile, tablet, and desktop viewports',
        required: false,
      }
    );
  }

  if (touchesPerf) {
    categories.add('performance');
    items.push({
      id: 'perf-bundle',
      category: 'performance',
      label: 'Verified production build (`npm run build`) stays within chunk size budgets',
      required: true,
    });
  }

  const detectedCategories = Array.from(categories);
  const mdLines: string[] = ['## Automated Code Review Checklist', ''];

  for (const cat of detectedCategories) {
    mdLines.push(`### ${CATEGORY_TITLES[cat]}`);
    for (const item of items.filter((i) => i.category === cat)) {
      const tag = item.required ? '**[Required]**' : '[Optional]';
      mdLines.push(`- [ ] ${tag} ${item.label}`);
    }
    mdLines.push('');
  }

  return {
    changedFiles: normalized,
    detectedCategories,
    items,
    markdown: mdLines.join('\n').trim(),
  };
}
