import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';

describe('Visual Regression & Component Token Suite (visualRegression)', () => {
  it('maintains consistent visual styling tokens across Button variants and sizes', () => {
    const { container } = render(
      <div>
        <Button variant="primary" size="md">Primary</Button>
        <Button variant="danger" size="sm">Danger</Button>
        <Button variant="outline" size="lg">Outline</Button>
      </div>
    );

    const primary = screen.getByRole('button', { name: 'Primary' });
    const danger = screen.getByRole('button', { name: 'Danger' });
    const outline = screen.getByRole('button', { name: 'Outline' });

    expect(primary.className).toContain('bg-indigo-600');
    expect(primary.className).toContain('h-9');
    expect(danger.className).toContain('bg-rose-600');
    expect(danger.className).toContain('h-8');
    expect(outline.className).toContain('border-slate-300');
    expect(outline.className).toContain('h-11');
    expect(container.firstChild).toMatchSnapshot();
  });

  it('maintains consistent semantic color tokens across Badge variants', () => {
    const { container } = render(
      <div>
        <Badge variant="success">Paid</Badge>
        <Badge variant="warning">Partial</Badge>
        <Badge variant="danger">Overdue</Badge>
        <Badge variant="neutral">Draft</Badge>
      </div>
    );

    expect(screen.getByText('Paid').className).toContain('bg-emerald-50');
    expect(screen.getByText('Partial').className).toContain('bg-amber-50');
    expect(screen.getByText('Overdue').className).toContain('bg-rose-50');
    expect(screen.getByText('Draft').className).toContain('bg-slate-100');
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders EmptyState dashed container, icon badge, and optional CTA button consistently', () => {
    const onAction = vi.fn();
    const { container } = render(
      <EmptyState
        icon={Users}
        title="No customers yet"
        description="Add your first customer to begin tracking."
        actionLabel="Add Customer"
        onAction={onAction}
      />
    );

    expect(screen.getByText('No customers yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Customer' })).toBeInTheDocument();
    expect(container.firstChild).toMatchSnapshot();
  });
});
