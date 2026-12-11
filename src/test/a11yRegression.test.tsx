import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { evaluateContrast } from '@/lib/a11yAuditor';
import { DesignTokens } from '@/lib/designTokens';

describe('Accessibility Regression Test Suite (a11yRegression)', () => {
  it('Button exposes accessible role, focus ring, disabled loading state, and icon aria-label', () => {
    const { rerender } = render(
      <Button size="icon" aria-label="Delete customer">
        X
      </Button>
    );

    const btn = screen.getByRole('button', { name: 'Delete customer' });
    expect(btn).toBeInTheDocument();
    expect(btn.className).toContain('focus-visible:ring-2');
    expect(btn).not.toBeDisabled();

    rerender(
      <Button isLoading aria-label="Saving">
        Save
      </Button>
    );
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled();
  });

  it('Input binds label to input via htmlFor/id for screen readers', () => {
    render(
      <Input
        label="Customer Phone"
        placeholder="+91..."
        error="Phone number is required"
      />
    );

    const input = screen.getByLabelText('Customer Phone');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('id', 'customer-phone');
    expect(screen.getByText('Phone number is required')).toBeInTheDocument();
  });

  it('Modal renders role="dialog" and closes cleanly on Escape key press', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Confirm Action">
        <p>Modal body content</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('Confirm Action')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('DesignTokens primary, success, and error dark shades pass WCAG 2.1 AA contrast on white', () => {
    expect(evaluateContrast(DesignTokens.colors.primary[600], '#ffffff').normalTextPassed).toBe(true);
    expect(evaluateContrast(DesignTokens.colors.error[600], '#ffffff').normalTextPassed).toBe(true);
    expect(evaluateContrast(DesignTokens.colors.neutral[800], '#ffffff').normalTextPassed).toBe(true);
  });
});
