/**
 * LocalFlow AI — Automated Technical Debt Prioritization Engine
 *
 * Scores and ranks technical debt items using a weighted Impact/Risk/Frequency
 * over Effort formula, assigning P0–P3 triage tiers and rendering Markdown summaries.
 */

export type DebtPriorityTier = 'P0' | 'P1' | 'P2' | 'P3';

export interface TechDebtItem {
  id: string;
  title: string;
  area: 'security' | 'performance' | 'reliability' | 'maintainability' | 'testing';
  impact: number; // 1 (low) to 5 (critical)
  risk: number; // 1 (low) to 5 (critical)
  frequency: number; // 1 (rare) to 5 (daily)
  effort: number; // 1 (trivial) to 5 (large)
}

export interface PrioritizedDebtItem extends TechDebtItem {
  priorityScore: number;
  tier: DebtPriorityTier;
}

export interface TechDebtReport {
  totalItems: number;
  items: PrioritizedDebtItem[];
  p0Count: number;
  p1Count: number;
  markdown: string;
}

function clampScale(val: number): number {
  return Math.max(1, Math.min(5, Math.round(val)));
}

/**
 * Computes weighted priority score: ((impact * 2) + (risk * 2) + frequency) / effort.
 */
export function calculateDebtScore(item: TechDebtItem): number {
  const impact = clampScale(item.impact);
  const risk = clampScale(item.risk);
  const frequency = clampScale(item.frequency);
  const effort = clampScale(item.effort);

  const raw = (impact * 2 + risk * 2 + frequency) / effort;
  return Math.round(raw * 10) / 10;
}

/**
 * Maps a numeric priority score to a P0–P3 triage tier.
 */
export function assignDebtTier(score: number): DebtPriorityTier {
  if (score >= 15) return 'P0';
  if (score >= 9) return 'P1';
  if (score >= 5) return 'P2';
  return 'P3';
}

/**
 * Scores, ranks, and formats technical debt items into a prioritized triage report.
 */
export function prioritizeTechDebt(items: TechDebtItem[]): TechDebtReport {
  const ranked: PrioritizedDebtItem[] = items
    .map((item) => {
      const priorityScore = calculateDebtScore(item);
      return {
        ...item,
        priorityScore,
        tier: assignDebtTier(priorityScore),
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const p0Count = ranked.filter((i) => i.tier === 'P0').length;
  const p1Count = ranked.filter((i) => i.tier === 'P1').length;

  const lines: string[] = [
    '# Technical Debt Priority Backlog',
    '',
    `- **Total Items**: ${ranked.length}`,
    `- **P0 Critical**: ${p0Count} | **P1 High**: ${p1Count}`,
    '',
    '| Tier | Score | Area | Title | Effort |',
    '|------|-------|------|-------|--------|',
    ...ranked.map(
      (i) => `| ${i.tier} | ${i.priorityScore} | ${i.area} | ${i.title} | ${i.effort}/5 |`
    ),
  ];

  return {
    totalItems: ranked.length,
    items: ranked,
    p0Count,
    p1Count,
    markdown: lines.join('\n'),
  };
}
