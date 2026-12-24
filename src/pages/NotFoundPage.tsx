import { Link } from 'react-router-dom';
import { useApp } from '../data/AppContext';
import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';

export function NotFoundPage() {
  const { user } = useApp();

  return (
    <PublicLayout>
      <SeoHead
        title="Page Not Found | AXIVON"
        description="The requested page could not be found."
        path="/404"
        noindex
      />
      <main className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
          The link you followed may have moved or does not exist.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {user && (
            <Link
              to="/app/dashboard"
              className="btn-press rounded-xl px-4 py-2.5 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Open Dashboard
            </Link>
          )}
          <Link
            to="/"
            className="btn-press rounded-xl border px-4 py-2.5 text-sm font-medium no-underline"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: user ? 'var(--bg-surface)' : 'var(--accent)',
              color: user ? 'var(--text-primary)' : 'var(--accent-fg)',
            }}
          >
            Go to Home
          </Link>
          <Link
            to="/contact"
            className="btn-press rounded-xl border px-4 py-2.5 text-sm font-medium no-underline"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
          >
            Contact Support
          </Link>
        </div>
      </main>
    </PublicLayout>
  );
}
