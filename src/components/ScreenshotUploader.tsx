import { useEffect, useState } from 'react';
import { ImagePlus, Maximize2, Trash2, X } from 'lucide-react';
import type { AttachmentKind, TradeAttachment } from '../types/journal';
import { addTradeAttachment, deleteTradeAttachment } from '../data/journalAttachmentData';
import { useApp } from '../data/AppContext';
import { hasProAccess } from '../domain/planLimits';
import { ProGateCard } from './ProGateCard';
import { optimizeScreenshot } from '../domain/screenshotCompress';
import { SelectMenu } from './SelectMenu';

export interface PendingScreenshot {
  tempId: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  kind: AttachmentKind;
}

interface ScreenshotUploaderProps {
  tradeId?: string;
  attachments?: TradeAttachment[];
  onChanged?: () => void;
  pendingFiles?: PendingScreenshot[];
  onAddPending?: (item: PendingScreenshot) => void;
  onRemovePending?: (tempId: string) => void;
  variant?: 'compact' | 'showcase';
}

const KIND_LABELS: Record<AttachmentKind, string> = {
  before: 'Before Trade',
  after: 'After Trade',
  chart: 'Chart Markup',
  other: 'Other',
};

export function ScreenshotUploader({
  tradeId,
  attachments = [],
  onChanged,
  pendingFiles = [],
  onAddPending,
  onRemovePending,
  variant = 'compact',
}: ScreenshotUploaderProps) {
  const { user, profile, pushToast } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const [kind, setKind] = useState<AttachmentKind>('chart');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [previewItem, setPreviewItem] = useState<{ src: string; title: string; kind: AttachmentKind } | null>(null);

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewItem]);

  async function processFiles(files: FileList | File[]) {
    if (!isPro) {
      pushToast('Chart screenshot attachments require Axivon Pro.', 'info');
      return;
    }
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) {
      pushToast('Select an image file (PNG, JPEG, or WebP).', 'error');
      return;
    }
    setUploading(true);
    let addedCount = 0;

    try {
      for (const file of list) {
        const optimized = await optimizeScreenshot(file);
        if (tradeId && user) {
          addTradeAttachment(
            user.id,
            tradeId,
            { name: file.name, type: optimized.type, size: optimized.size },
            optimized.dataUrl,
            kind
          );
          addedCount += 1;
        } else if (onAddPending) {
          onAddPending({
            tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            type: optimized.type,
            size: optimized.size,
            dataUrl: optimized.dataUrl,
            kind,
          });
          addedCount += 1;
        }
      }
      if (addedCount > 0) {
        pushToast(addedCount === 1 ? 'Screenshot attached.' : `${addedCount} screenshots attached.`, 'success');
        onChanged?.();
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemovePersisted(id: string) {
    if (!user) return;
    const synced = await deleteTradeAttachment(user.id, id);
    if (synced) {
      pushToast('Screenshot removed.', 'info');
    }
    onChanged?.();
  }

  const items = tradeId
    ? attachments.map((a) => ({ id: a.id, src: a.dataUrl, title: a.fileName, kind: a.attachmentKind, isDraft: false }))
    : pendingFiles.map((p) => ({ id: p.tempId, src: p.dataUrl, title: p.name, kind: p.kind, isDraft: true }));

  return (
    <div
      className="space-y-4"
      onPaste={(e) => {
        if (!isPro) return;
        const pasted = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
        if (pasted.length > 0) {
          e.preventDefault();
          void processFiles(pasted);
        }
      }}
    >
      {!isPro ? (
        <ProGateCard
          compact
          title="Chart Screenshot Attachments"
          description="Attach before/after chart markups directly to your trades with Axivon Pro."
        />
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) void processFiles(e.dataTransfer.files);
          }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4 transition-colors"
          style={{
            borderColor: dragging ? 'var(--accent)' : 'var(--border-strong)',
            backgroundColor: dragging ? 'var(--accent-soft)' : 'var(--bg-elevated)',
          }}
        >
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Drop chart images here, paste (<kbd className="font-mono">Ctrl+V</kbd>), or browse files.
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <div className="w-full sm:w-36">
              <SelectMenu
                size="sm"
                value={kind}
                onChange={(v) => setKind(v as AttachmentKind)}
                options={Object.entries(KIND_LABELS).map(([k, label]) => ({ value: k, label }))}
              />
            </div>

            <label
              className="btn-press inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-medium sm:h-9 sm:w-auto"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              <ImagePlus className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Upload Screenshots'}</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  if (e.target.files?.length) void processFiles(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
                disabled={uploading}
              />
            </label>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div
          className={
            variant === 'showcase'
              ? items.length === 1
                ? 'grid grid-cols-1 gap-4'
                : items.length === 2
                  ? 'grid gap-4 md:grid-cols-2'
                  : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
          }
        >
          {items.map((item) => {
            const singleShowcase = variant === 'showcase' && items.length === 1;
            const multiShowcase = variant === 'showcase' && items.length === 2;
            return (
              <div
                key={item.id}
                className="group overflow-hidden rounded-2xl border"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem({ src: item.src, title: item.title, kind: item.kind })}
                  className="relative block w-full cursor-zoom-in overflow-hidden text-left"
                  style={{ backgroundColor: 'var(--bg-app)' }}
                  aria-label={`Preview ${item.title}`}
                >
                  <img
                    src={item.src}
                    alt={item.title}
                    className={
                      singleShowcase
                        ? 'max-h-[480px] w-full object-contain'
                        : multiShowcase
                          ? 'h-64 w-full object-contain'
                          : 'h-48 w-full object-cover'
                    }
                  />
                  <span
                    className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.86)', color: '#fff' }}
                  >
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                    <span>Expand</span>
                  </span>
                </button>
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium"
                      style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                    >
                      {KIND_LABELS[item.kind]}
                    </span>
                    <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                      {item.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => (item.isDraft ? onRemovePending?.(item.id) : handleRemovePersisted(item.id))}
                    aria-label={`Remove ${item.title}`}
                    className="btn-press inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors"
                    style={{ backgroundColor: 'var(--loss-bg)', color: 'var(--loss)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setPreviewItem(null)} role="dialog" aria-modal="true" aria-label={previewItem.title}>
          <div className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-4 border-b px-4 py-3" style={{ borderColor: 'var(--border)' }}>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{previewItem.title}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{KIND_LABELS[previewItem.kind]}</div>
              </div>
              <button type="button" onClick={() => setPreviewItem(null)} aria-label="Close preview" className="rounded-lg border p-1.5" style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <img src={previewItem.src} alt={previewItem.title} className="max-h-[78vh] w-auto max-w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
