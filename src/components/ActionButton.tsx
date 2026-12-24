import React from 'react';
import { Loader2 } from 'lucide-react';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost';
  loading?: boolean;
  disabledReason?: string;
}

/**
 * 6-rule button:
 * 1. >= 44px tap target height
 * 2. Action-specific label passed via children
 * 3. One primary button per screen; secondary/cancel uses ghost
 * 4. Loading preserves width, swaps label for spinner, and blocks repeat clicks
 * 5. Visible keyboard focus ring (never outline-none without ring)
 * 6. Disabled state explains why via disabledReason
 */
export function ActionButton({
  variant = 'primary',
  loading = false,
  disabled = false,
  disabledReason,
  className = '',
  children,
  onClick,
  style,
  type = 'button',
  ...rest
}: ActionButtonProps) {
  const isDisabled = disabled || loading;
  const reasonText = disabled && !loading ? disabledReason : undefined;

  const variantClasses =
    variant === 'primary'
      ? 'hover:brightness-110'
      : 'bg-transparent hover:bg-white/[0.06]';

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? {
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-fg)',
        }
      : {
          color: 'var(--text-secondary)',
        };

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        title={reasonText}
        onClick={(e) => {
          if (loading) {
            e.preventDefault();
            return;
          }
          onClick?.(e);
        }}
        className={`btn-press relative inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-app)] disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses} ${className}`}
        style={{ ...variantStyle, ...style }}
        {...rest}
      >
        <span className={loading ? 'invisible' : 'inline-flex items-center gap-2'}>
          {children}
        </span>
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <Loader2 className="h-4 w-4 animate-spin" />
          </span>
        )}
      </button>
      {reasonText && (
        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
          {reasonText}
        </span>
      )}
    </div>
  );
}
