import { describe, it, expect } from 'vitest';
import {
  calculateDebtScore,
  assignDebtTier,
  prioritizeTechDebt,
} from '@/lib/techDebtPrioritizer';

describe('Automated Technical Debt Prioritization (techDebtPrioritizer)', () => {
  it('calculates weighted priority scores and clamps out-of-range inputs', () => {
    const score = calculateDebtScore({
      id: 'td-1',
      title: 'Fix missing RLS check',
      area: 'security',
      impact: 5,
      risk: 5,
      frequency: 5,
      effort: 1,
    });
    expect(score).toBe(25);
    expect(assignDebtTier(score)).toBe('P0');

    expect(assignDebtTier(10)).toBe('P1');
    expect(assignDebtTier(6)).toBe('P2');
    expect(assignDebtTier(3)).toBe('P3');
  });

  it('ranks technical debt items descending by priority score and renders Markdown table', () => {
    const report = prioritizeTechDebt([
      {
        id: 'td-low',
        title: 'Rename legacy CSS helper',
        area: 'maintainability',
        impact: 1,
        risk: 1,
        frequency: 1,
        effort: 3,
      },
      {
        id: 'td-high',
        title: 'Remove redundant customer index',
        area: 'performance',
        impact: 4,
        risk: 3,
        frequency: 4,
        effort: 1,
      },
    ]);

    expect(report.totalItems).toBe(2);
    expect(report.p0Count).toBe(1);
    expect(report.items[0].id).toBe('td-high');
    expect(report.items[1].id).toBe('td-low');
    expect(report.markdown).toContain('| Tier | Score | Area | Title | Effort |');
    expect(report.markdown).toContain('Remove redundant customer index');
  });
});
