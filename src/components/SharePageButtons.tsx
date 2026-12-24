import { useEffect, useRef, useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { SITE_URL } from './SeoHead';

interface SharePageButtonsProps {
  title: string;
  path: string;
  summary?: string;
  compact?: boolean;
}

export function SharePageButtons({
  title,
  path,
  summary,
  compact = false,
}: SharePageButtonsProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const shareUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? `${window.location.origin}${cleanPath}`
      : `${SITE_URL}${cleanPath}`;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleNativeShare() {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title,
        text: summary ?? title,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet.
    }
  }

  const xHref = `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`;
  const linkedInHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;

  const actionClass =
    'inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium no-underline transition-colors hover:text-[var(--text-primary)] sm:min-h-[30px]';

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      {!compact && (
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Share
        </span>
      )}

      <button
        type="button"
        onClick={handleCopy}
        className={actionClass}
        style={{ color: copied ? 'var(--accent)' : 'var(--text-muted)' }}
        aria-label={copied ? 'Link copied to clipboard' : 'Copy page link'}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{copied ? 'Copied' : 'Copy link'}</span>
      </button>

      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        className={actionClass}
        style={{ color: 'var(--text-muted)' }}
        aria-label="Share on X"
      >
        <span>X</span>
      </a>

      <a
        href={linkedInHref}
        target="_blank"
        rel="noopener noreferrer"
        className={actionClass}
        style={{ color: 'var(--text-muted)' }}
        aria-label="Share on LinkedIn"
      >
        <span>LinkedIn</span>
      </a>

      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          className={actionClass}
          style={{ color: 'var(--text-muted)' }}
          aria-label="Share using device menu"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Share</span>
        </button>
      )}

      <span className="sr-only" aria-live="polite">
        {copied ? 'Page link copied to clipboard.' : ''}
      </span>
    </div>
  );
}
