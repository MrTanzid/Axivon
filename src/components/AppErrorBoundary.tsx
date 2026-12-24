import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="flex min-h-svh items-center justify-center px-4 py-12"
        style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-7 text-center"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            This screen encountered an unexpected error. Your saved local journal data remains intact.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Try Again</span>
            </button>
            <a
              href="/app/dashboard"
              className="inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium no-underline"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
            >
              Dashboard
            </a>
            <a
              href="/contact"
              className="inline-flex h-10 items-center rounded-xl px-3 text-sm font-medium no-underline hover:underline"
              style={{ color: 'var(--text-secondary)' }}
            >
              Contact Support
            </a>
          </div>
        </div>
      </div>
    );
  }
}
