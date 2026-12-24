import { Link, useNavigate, useParams } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import { createAccount, getAccountById, updateAccount, type AccountInput } from '../data/accountData';
import { FREE_MAX_ACTIVE_ACCOUNTS, canCreateActiveAccount } from '../domain/planLimits';
import { AccountProfileForm } from '../components/AccountProfileForm';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';

export function AccountFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, profile, accounts, setActiveAccountId, refresh, pushToast } = useApp();

  if (!user) return null;

  const isEdit = Boolean(id);
  const existing = id ? getAccountById(user.id, id) : null;
  const activeCount = accounts.filter((a) => a.status === 'active').length;
  const canCreate = canCreateActiveAccount(profile, activeCount);

  if (!isEdit && !canCreate) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <PageHeader title="Upgrade to Pro" />
        <EmptyState
          icon={Wallet}
          title={`Free plan includes ${FREE_MAX_ACTIVE_ACCOUNTS} active account profile`}
          description="Upgrade to AXIVON Pro to manage unlimited personal, prop challenge, and funded account profiles."
          actions={
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/app/billing?plan=pro"
                className="btn-press rounded-xl px-4 py-2 text-sm font-semibold no-underline"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Upgrade to Pro
              </Link>
              <Link
                to="/app/accounts"
                className="btn-press rounded-xl border px-4 py-2 text-sm font-medium no-underline"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                Back to Accounts
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (isEdit && !existing) {
    return (
      <div className="space-y-5">
        <PageHeader title="Account Not Found" />
        <EmptyState
          icon={Wallet}
          title="This account profile does not exist"
          description="It may have been deleted or belongs to a different user session."
          actions={
            <Link
              to="/app/accounts"
              className="btn-press rounded-xl px-4 py-2 text-sm font-medium no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Back to Accounts
            </Link>
          }
        />
      </div>
    );
  }

  function handleSubmit(values: AccountInput) {
    if (!user) return;
    if (isEdit && existing) {
      updateAccount(user.id, existing.id, values);
      pushToast(`Account "${values.name}" updated.`, 'success');
      refresh();
      navigate(`/app/accounts/${existing.id}`);
    } else {
      const created = createAccount(user.id, values);
      setActiveAccountId(created.id);
      pushToast(`Account "${created.name}" created.`, 'success');
      refresh();
      navigate(`/app/accounts/${created.id}`);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title={isEdit ? `Edit ${existing?.name}` : 'Create Account Profile'}
        description={
          isEdit
            ? 'Update account metadata, currency, or starting balance.'
            : 'Each profile keeps one broker or prop firm account completely separated.'
        }
      />

      <div
        className="rounded-2xl border p-6"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
      >
        <AccountProfileForm
          initial={existing ?? undefined}
          submitLabel={isEdit ? 'Save Changes' : 'Create Account'}
          onSubmit={handleSubmit}
          onCancel={() => navigate(-1)}
        />
      </div>
    </div>
  );
}
