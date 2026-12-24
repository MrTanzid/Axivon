import React, { useRef } from 'react';
import { ArrowRight, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import type { AccountProfile } from '../types/journal';
import { SelectMenu } from './SelectMenu';
import {
  ImportFileDropzone,
  type SelectedImportFile,
  type SelectedScreenshotFile,
} from './ImportFileDropzone';

const COLOR_DOT: Record<string, string> = {
  emerald: 'var(--accent)',
  blue: 'var(--signal)',
  amber: 'var(--highlight)',
  rose: 'var(--loss)',
  slate: 'var(--text-secondary)',
};

interface ImportUploadFormProps {
  activeAccounts: AccountProfile[];
  accountId: string;
  onAccountChange: (id: string) => void;
  file: SelectedImportFile | null;
  screenshots: SelectedScreenshotFile[];
  onPickFiles: (files: FileList | File[]) => void;
  onClearFile: () => void;
  onRemoveScreenshot: (id: string) => void;
  onClearScreenshots: () => void;
  onLoadSample: (kind: 'html' | 'csv') => void;
  reading: boolean;
  analyzing: boolean;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function ImportUploadForm({
  activeAccounts,
  accountId,
  onAccountChange,
  file,
  screenshots,
  onPickFiles,
  onClearFile,
  onRemoveScreenshot,
  onClearScreenshots,
  onLoadSample,
  reading,
  analyzing,
  error,
  onSubmit,
}: ImportUploadFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isScreenshotMode = screenshots.length > 0;
  const hasPayload = isScreenshotMode || Boolean(file);

  const accountOptions = activeAccounts.map((a) => ({
    value: a.id,
    label: `${a.name} (${a.currency})`,
    meta: `${a.accountType} · ${a.brokerName || a.timezone}`,
    dotColor: COLOR_DOT[a.colorKey] ?? 'var(--accent)',
  }));

  function handleClearFile() {
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClearFile();
  }

  function handleClearScreenshots() {
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClearScreenshots();
  }

  return (
    <form
      onSubmit={onSubmit}
      onPaste={(e) => {
        const pastedImages = Array.from(e.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith('image/')
        );
        if (pastedImages.length > 0) {
          e.preventDefault();
          onPickFiles(pastedImages);
        }
      }}
      className="overflow-hidden rounded-2xl border"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)' }}
    >
      <div
        className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-6"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="w-full sm:max-w-xs">
          <SelectMenu
            id="imp-acc"
            label="Target Account"
            value={accountId}
            options={accountOptions}
            onChange={onAccountChange}
            disabled={analyzing}
          />
        </div>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Auto-detects HTML, XML, CSV, or Screenshots
        </span>
      </div>

      <div className="p-4 sm:p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border px-4 py-3 text-sm"
            style={{ backgroundColor: 'var(--loss-bg)', borderColor: 'var(--loss)', color: 'var(--loss)' }}
          >
            {error}
          </div>
        )}

        <ImportFileDropzone
          isScreenshotMode={isScreenshotMode}
          file={file}
          screenshots={screenshots}
          reading={reading}
          analyzing={analyzing}
          onPickFiles={onPickFiles}
          onClearFile={handleClearFile}
          onRemoveScreenshot={onRemoveScreenshot}
          onClearScreenshots={handleClearScreenshots}
          onLoadSample={onLoadSample}
          fileInputRef={fileInputRef}
        />
      </div>

      <div
        className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
      >
        <span className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          {isScreenshotMode ? (
            <>
              <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>AI screenshot scan · checks duplicates automatically</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <span>Local file parse only · no MT5 password needed</span>
            </>
          )}
        </span>

        <button
          type="submit"
          disabled={!hasPayload || reading || analyzing}
          className="btn-press inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-40 sm:h-10 sm:min-h-0 sm:w-auto"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          {analyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{isScreenshotMode ? 'Extracting & checking duplicates...' : 'Analyzing...'}</span>
            </>
          ) : (
            <>
              <span>{isScreenshotMode ? 'Extract Trades with AI' : 'Analyze Statement'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
