import { useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  createStrategy,
  createTag,
  deleteStrategy,
  deleteTag,
  listStrategies,
  listTags,
  updateStrategy,
} from '../data/strategyTagData';
import { listTrades } from '../data/tradeData';
import { calculateAccountMetrics } from '../domain/metrics';
import type { Strategy, Tag, TagCategory } from '../types/journal';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SegmentedControl } from '../components/SegmentedControl';
import { StrategyCard } from '../components/StrategyCard';
import { StrategyFormModal } from '../components/StrategyFormModal';
import { TagFormModal } from '../components/TagFormModal';
import { TagsPanel } from '../components/TagsPanel';
import { ProGateCard } from '../components/ProGateCard';
import { hasProAccess } from '../domain/planLimits';

export function StrategiesPage() {
  const { user, profile, accounts, activeAccountId, preferences, refresh, pushToast } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [section, setSection] = useState<'playbooks' | 'tags'>('playbooks');
  const [modalOpen, setModalOpen] = useState(false);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Strategy | null>(null);
  const [deleteTagTarget, setDeleteTagTarget] = useState<Tag | null>(null);
  const [, setTick] = useState(0);

  if (!user) return null;

  if (!isPro) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Strategies & Tags"
          description="Rule-based playbooks and custom setup or mistake tags."
        />
        <ProGateCard
          title="Strategies, Playbooks & Custom Tags"
          description="Define entry and exit rules, tag setups and mistakes, and compare win rate and profit factor per playbook with Axivon Pro."
        />
      </div>
    );
  }

  const activeAccount =
    activeAccountId === 'all' ? null : accounts.find((a) => a.id === activeAccountId) ?? null;
  const currency = activeAccount?.currency ?? 'USD';
  const numFmt = preferences?.numberFormat ?? 'en-US';
  const strategies = listStrategies(user.id, false);
  const tags = listTags(user.id);
  const trades = listTrades(user.id, { accountId: activeAccountId });

  function handleSaveStrategy(values: {
    name: string;
    description: string | null;
    entryRules: string | null;
    exitRules: string | null;
    colorKey: string;
  }) {
    if (!user) return;
    if (editingStrategy) {
      updateStrategy(user.id, editingStrategy.id, values);
      pushToast(`Strategy "${values.name}" updated.`, 'success');
    } else {
      createStrategy(user.id, values);
      pushToast(`Strategy "${values.name}" created.`, 'success');
    }
    setModalOpen(false);
    setEditingStrategy(null);
    refresh();
    setTick((n) => n + 1);
  }

  async function handleConfirmDeleteStrategy() {
    if (!user || !deleteTarget) return;
    const targetName = deleteTarget.name;
    const synced = await deleteStrategy(user.id, deleteTarget.id);
    if (synced) {
      pushToast(`Strategy "${targetName}" deleted.`, 'info');
    }
    setDeleteTarget(null);
    refresh();
    setTick((n) => n + 1);
  }

  function handleCreateTag(name: string, category: TagCategory) {
    if (!user) return;
    createTag(user.id, name, category);
    pushToast(`Tag "${name.trim()}" added.`, 'success');
    refresh();
    setTick((n) => n + 1);
  }

  async function handleConfirmDeleteTag() {
    if (!user || !deleteTagTarget) return;
    const tagName = deleteTagTarget.name;
    const synced = await deleteTag(user.id, deleteTagTarget.id);
    if (synced) {
      pushToast(`Tag "${tagName}" removed.`, 'info');
    }
    setDeleteTagTarget(null);
    refresh();
    setTick((n) => n + 1);
  }

  const gridColsClass =
    strategies.length <= 2
      ? 'grid gap-5 md:grid-cols-2'
      : 'grid gap-5 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Strategies & Tags"
        actions={
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            <SegmentedControl
              ariaLabel="Strategies view"
              size="md"
              value={section}
              onChange={setSection}
              options={[
                { key: 'playbooks', label: `Playbooks (${strategies.length})` },
                { key: 'tags', label: `Tags (${tags.length})` },
              ]}
            />
            {section === 'playbooks' ? (
              <button
                type="button"
                onClick={() => {
                  setEditingStrategy(null);
                  setModalOpen(true);
                }}
                className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold sm:h-10 sm:w-auto"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Strategy</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTagModalOpen(true)}
                className="btn-press inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold sm:h-10 sm:w-auto"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Tag</span>
              </button>
            )}
          </div>
        }
      />

      {section === 'playbooks' ? (
        strategies.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No strategy playbooks yet"
            description="Create your first playbook with entry and exit rules to compare win rate and profit factor per setup."
            actions={
              <button
                type="button"
                onClick={() => {
                  setEditingStrategy(null);
                  setModalOpen(true);
                }}
                className="btn-press inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create First Strategy</span>
              </button>
            }
          />
        ) : (
          <div className={gridColsClass}>
            {strategies.map((strat) => {
              const stratTrades = trades.filter((t) => t.strategyId === strat.id);
              const metrics = calculateAccountMetrics(stratTrades, 0, []);
              return (
                <StrategyCard
                  key={strat.id}
                  strategy={strat}
                  metrics={metrics}
                  currency={currency}
                  numFmt={numFmt}
                  onEdit={(s) => {
                    setEditingStrategy(s);
                    setModalOpen(true);
                  }}
                  onDelete={setDeleteTarget}
                />
              );
            })}

            {strategies.length === 1 && (
              <button
                type="button"
                onClick={() => {
                  setEditingStrategy(null);
                  setModalOpen(true);
                }}
                className="group flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-app)' }}
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-3 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Add Another Strategy
                </span>
                <span className="mt-1 max-w-xs text-xs" style={{ color: 'var(--text-muted)' }}>
                  Define a new setup playbook with clear entry rules, exit rules, and tracked expectancy.
                </span>
              </button>
            )}
          </div>
        )
      ) : (
        <TagsPanel
          tags={tags}
          trades={trades}
          currency={currency}
          numFmt={numFmt}
          onOpenNewModal={() => setTagModalOpen(true)}
          onDeleteTag={setDeleteTagTarget}
        />
      )}

      <StrategyFormModal
        open={modalOpen}
        initial={editingStrategy}
        onSave={handleSaveStrategy}
        onClose={() => {
          setModalOpen(false);
          setEditingStrategy(null);
        }}
      />

      <TagFormModal
        open={tagModalOpen}
        onSave={handleCreateTag}
        onClose={() => setTagModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description="Existing trades assigned to this strategy will remain intact but become unassigned."
        confirmLabel="Delete Strategy"
        destructive
        onConfirm={handleConfirmDeleteStrategy}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTagTarget)}
        title={`Delete tag "${deleteTagTarget?.name ?? ''}"?`}
        description="Existing trades labeled with this tag will stay intact."
        confirmLabel="Delete Tag"
        destructive
        onConfirm={handleConfirmDeleteTag}
        onCancel={() => setDeleteTagTarget(null)}
      />
    </div>
  );
}
