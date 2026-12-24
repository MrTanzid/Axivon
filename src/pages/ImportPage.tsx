import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, HelpCircle, Wallet } from 'lucide-react';
import { useApp } from '../data/AppContext';
import {
  createAndAnalyzeImportBatch,
  createAndAnalyzeScreenshotImportBatch,
} from '../data/importData';
import { SAMPLE_MT5_CSV, SAMPLE_MT5_HTML } from '../data/seedData';
import {
  isImageImportFile,
  validateImportFile,
  validateScreenshotFiles,
} from '../domain/validation';
import type { SelectedScreenshotFile } from '../components/ImportFileDropzone';
import { PageHeader } from '../components/MetricCard';
import { EmptyState } from '../components/EmptyState';
import { ImportUploadForm } from '../components/ImportUploadForm';
import { ProGateCard } from '../components/ProGateCard';
import { hasProAccess } from '../domain/planLimits';

function detectUserTimezone(fallback = 'UTC'): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.trim() ? tz : fallback;
  } catch {
    return fallback;
  }
}

export function ImportPage() {
  const navigate = useNavigate();
  const { user, profile, accounts, activeAccountId, pushToast } = useApp();
  const isPro = hasProAccess(profile, user?.email);
  const activeAccounts = accounts.filter((a) => a.status === 'active');

  const defaultId = activeAccountId !== 'all' ? activeAccountId : activeAccounts[0]?.id ?? '';
  const [accountId, setAccountId] = useState(defaultId);
  const selectedAcc = accounts.find((a) => a.id === accountId);

  const timezone = detectUserTimezone(profile?.timezone ?? selectedAcc?.timezone ?? 'UTC');
  const [file, setFile] = useState<{ name: string; size: number; text: string } | null>(null);
  const [screenshots, setScreenshots] = useState<SelectedScreenshotFile[]>([]);
  const [reading, setReading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    return () => {
      screenshots.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    };
  }, []);

  if (!user) return null;

  if (activeAccounts.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Import MT5 Data" />
        <EmptyState
          icon={Wallet}
          title="No active account profile"
          description="Create an account profile before importing an MT5 statement."
          actions={
            <Link
              to="/app/accounts/new"
              className="btn-press rounded-xl px-4 py-2 text-sm font-semibold no-underline"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Create Account
            </Link>
          }
        />
      </div>
    );
  }

  function clearAllScreenshots() {
    setScreenshots((prev) => {
      prev.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      return [];
    });
  }

  function removeScreenshot(id: string) {
    setScreenshots((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
    setError(null);
  }

  function handlePickFiles(pickedList: FileList | File[]) {
    setError(null);
    const list = Array.from(pickedList);
    if (list.length === 0) return;

    const hasImages = list.some((f) => isImageImportFile(f));
    if (screenshots.length > 0 || hasImages) {
      if (!isPro) {
        setError(
          'MT5 Mobile Screenshot AI import is a Pro feature. Upgrade to Axivon Pro at /app/billing. HTML, XML, and CSV statement imports remain free!'
        );
        pushToast('Screenshot AI import requires Axivon Pro.', 'info');
        return;
      }
      setFile(null);
      const nextFiles = [...screenshots.map((s) => s.file), ...list];
      const err = validateScreenshotFiles(nextFiles);
      if (err) {
        setError(err);
        return;
      }
      const added: SelectedScreenshotFile[] = list.map((img) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file: img,
        previewUrl: URL.createObjectURL(img),
      }));
      setScreenshots((prev) => [...prev, ...added]);
      return;
    }

    const picked = list[0];
    const validationError = validateImportFile({ name: picked.name, size: picked.size });
    if (validationError) {
      setError(validationError);
      setFile(null);
      return;
    }

    clearAllScreenshots();
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      setFile({
        name: picked.name,
        size: picked.size,
        text: String(reader.result ?? ''),
      });
      setReading(false);
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Check file permissions and try again.');
      setFile(null);
      setReading(false);
    };
    reader.readAsText(picked);
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !accountId || analyzing) return;
    setError(null);

    if (screenshots.length > 0) {
      setAnalyzing(true);
      try {
        const batch = await createAndAnalyzeScreenshotImportBatch(
          user.id,
          accountId,
          screenshots.map((s) => s.file),
          timezone
        );
        clearAllScreenshots();
        navigate(`/app/import/${batch.id}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to extract trades from screenshot.');
        setAnalyzing(false);
      }
      return;
    }

    if (!file) return;
    setAnalyzing(true);
    try {
      const batch = createAndAnalyzeImportBatch(
        user.id,
        accountId,
        file.name,
        file.text,
        timezone
      );
      navigate(`/app/import/${batch.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse file.');
      setAnalyzing(false);
    }
  }

  function handleLoadSample(kind: 'html' | 'csv') {
    if (!user || !accountId || analyzing) return;
    setError(null);
    setAnalyzing(true);
    try {
      const fileName = kind === 'html' ? 'sample-mt5-report.html' : 'sample-mt5-deals.csv';
      const text = kind === 'html' ? SAMPLE_MT5_HTML : SAMPLE_MT5_CSV;
      const batch = createAndAnalyzeImportBatch(
        user.id,
        accountId,
        fileName,
        text,
        timezone,
        kind === 'html' ? 'mt5_html' : 'csv'
      );
      pushToast(`Loaded ${fileName} for preview.`, 'info');
      navigate(`/app/import/${batch.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sample file.');
      setAnalyzing(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Import MT5 Data"
        description="Drop an MT5 HTML, XML, CSV statement, or mobile screenshot. Format and timezone are detected automatically."
        actions={
          <button
            type="button"
            aria-expanded={guideOpen}
            onClick={() => setGuideOpen((v) => !v)}
            className="btn-press inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
            style={{ color: 'var(--text-secondary)', backgroundColor: guideOpen ? 'var(--bg-surface)' : 'transparent' }}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>How to export</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${guideOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        }
      />

      {guideOpen && (
        <div
          className="rounded-2xl border px-5 py-4 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
        >
          <ol className="grid gap-3 sm:grid-cols-3">
            <li>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>1. Desktop Export · </span>
              In MT5 Toolbox, open Account History, right-click, and choose Report &rarr; HTML or Open XML.
            </li>
            <li>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>2. Mobile Screenshots · </span>
              If MT5 Mobile has no export button, drop 1–5 History screenshots directly below.
            </li>
            <li>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>3. Auto-Detected · </span>
              File format and your local timezone ({timezone}) are applied automatically.
            </li>
          </ol>
        </div>
      )}

      {!isPro && (
        <ProGateCard
          compact
          title="MT5 Mobile Screenshot AI Import"
          description="HTML, XML, and CSV imports are free forever. Upgrade to Pro to extract trades directly from phone screenshots with AI."
        />
      )}

      <ImportUploadForm
        activeAccounts={activeAccounts}
        accountId={accountId}
        onAccountChange={setAccountId}
        file={file}
        screenshots={screenshots}
        onPickFiles={handlePickFiles}
        onClearFile={() => {
          setFile(null);
          setError(null);
        }}
        onRemoveScreenshot={removeScreenshot}
        onClearScreenshots={() => {
          clearAllScreenshots();
          setError(null);
        }}
        onLoadSample={handleLoadSample}
        reading={reading}
        analyzing={analyzing}
        error={error}
        onSubmit={(e) => void handleAnalyze(e)}
      />
    </div>
  );
}
