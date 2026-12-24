import React, { useState } from 'react';
import { CheckCircle2, FileUp, ImagePlus, Loader2, Sparkles, X } from 'lucide-react';

export interface SelectedImportFile {
  name: string;
  size: number;
  text: string;
}

export interface SelectedScreenshotFile {
  id: string;
  file: File;
  previewUrl: string;
}

interface ImportFileDropzoneProps {
  isScreenshotMode: boolean;
  file: SelectedImportFile | null;
  screenshots: SelectedScreenshotFile[];
  reading: boolean;
  analyzing: boolean;
  onPickFiles: (files: FileList | File[]) => void;
  onClearFile: () => void;
  onRemoveScreenshot: (id: string) => void;
  onClearScreenshots: () => void;
  onLoadSample: (kind: 'html' | 'csv') => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function ImportFileDropzone({
  isScreenshotMode,
  file,
  screenshots,
  reading,
  analyzing,
  onPickFiles,
  onClearFile,
  onRemoveScreenshot,
  onClearScreenshots,
  onLoadSample,
  fileInputRef,
}: ImportFileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const detectedExt = file?.name.split('.').pop()?.toUpperCase() ?? null;
  const acceptAttr = isScreenshotMode
    ? 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp'
    : '.html,.htm,.xml,.csv,image/png,image/jpeg,image/webp';

  if (isScreenshotMode) {
    return (
      <>
        <input
          ref={fileInputRef}
          id="mt5-file-input"
          type="file"
          accept={acceptAttr}
          multiple
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onPickFiles(e.target.files);
            }
          }}
          disabled={reading || analyzing}
          className="sr-only"
        />

        {screenshots.length === 0 ? (
          <label
            htmlFor="mt5-file-input"
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                onPickFiles(e.dataTransfer.files);
              }
            }}
            className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-9 text-center transition-colors sm:px-6 sm:py-12"
            style={{
              borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
              backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-app)',
            }}
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {analyzing ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <p className="mt-4 text-base font-semibold">
              Drop MT5 mobile history screenshots here, or{' '}
              <span style={{ color: 'var(--accent)' }}>browse images</span>
            </p>
            <p className="mt-1.5 max-w-md text-xs" style={{ color: 'var(--text-muted)' }}>
              Upload 1–5 PNG, JPEG, or WebP screenshots. Screenshots are used only for AI extraction, automatically discarded afterward, and checked for duplicates before importing.
            </p>
          </label>
        ) : (
            <div
              className="space-y-4 rounded-2xl border p-4 sm:p-5"
              style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-app)' }}
            >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium"
                  style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{screenshots.length} screenshot{screenshots.length === 1 ? '' : 's'} ready for AI scan</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                {screenshots.length < 5 && (
                  <label
                    htmlFor="mt5-file-input"
                    className="btn-press cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    + Add More ({screenshots.length}/5)
                  </label>
                )}
                <button
                  type="button"
                  onClick={onClearScreenshots}
                  disabled={analyzing}
                  className="btn-press rounded-xl px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {screenshots.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border p-2.5"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{item.file.name}</p>
                    <p className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {formatFileSize(item.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => onRemoveScreenshot(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                    className="btn-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg disabled:opacity-40 sm:h-8 sm:w-8"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        id="mt5-file-input"
        type="file"
        accept={acceptAttr}
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onPickFiles(e.target.files);
          }
        }}
        disabled={reading || analyzing}
        className="sr-only"
      />

      {!file ? (
        <>
          <label
            htmlFor="mt5-file-input"
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                onPickFiles(e.dataTransfer.files);
              }
            }}
            className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-9 text-center transition-colors sm:px-6 sm:py-12"
            style={{
              borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
              backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--bg-app)',
            }}
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {reading ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <FileUp className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <p className="mt-4 text-base font-semibold">
              {reading ? 'Reading statement file...' : 'Drop MT5 statement or mobile screenshot here, or '}
              {!reading && <span style={{ color: 'var(--accent)' }}>browse files</span>}
            </p>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              Supports MT5 HTML (.html, .htm), Open XML (.xml), CSV (.csv), or MT5 Mobile screenshots (.png, .jpg, .webp)
            </p>
          </label>

          <div
            className="mt-3 flex flex-wrap items-center justify-end gap-2.5 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>Test without an export:</span>
            <button
              type="button"
              disabled={reading || analyzing}
              onClick={() => onLoadSample('html')}
              className="font-medium underline-offset-4 hover:underline disabled:opacity-40"
              style={{ color: 'var(--accent)' }}
            >
              Sample HTML
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={reading || analyzing}
              onClick={() => onLoadSample('csv')}
              className="font-medium underline-offset-4 hover:underline disabled:opacity-40"
              style={{ color: 'var(--text-secondary)' }}
            >
              Sample CSV
            </button>
          </div>
        </>
      ) : (
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5"
          style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg-app)' }}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              {detectedExt ?? 'FILE'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold">{file.name}</span>
                <span
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--profit-bg)', color: 'var(--profit)' }}
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Ready</span>
                </span>
              </div>
              <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {formatFileSize(file.size)} · Ready to stage and check duplicates
              </p>
            </div>
          </div>

          <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
            <label
              htmlFor="mt5-file-input"
              className="btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-xl px-3 py-1.5 text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              Replace
            </label>
            <button
              type="button"
              onClick={onClearFile}
              disabled={analyzing}
              aria-label="Remove selected file"
              className="btn-press inline-flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-40"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
