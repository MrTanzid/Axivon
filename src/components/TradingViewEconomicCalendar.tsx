import { useEffect, useRef, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

interface TradingViewEconomicCalendarProps {
  colorTheme: 'dark' | 'light';
  importanceFilter: string;
  currencyFilter: string;
  reloadNonce: number;
  onRetry: () => void;
}

export function TradingViewEconomicCalendar({
  colorTheme,
  importanceFilter,
  currencyFilter,
  reloadNonce,
  onRetry,
}: TradingViewEconomicCalendarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('error');
      return;
    }

    setStatus('loading');
    container.replaceChildren();

    const widgetSlot = document.createElement('div');
    widgetSlot.className = 'tradingview-widget-container__widget h-full w-full';
    container.appendChild(widgetSlot);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-events.js';
    script.async = true;

    const config: Record<string, unknown> = {
      colorTheme,
      isTransparent: true,
      width: '100%',
      height: '100%',
      locale: 'en',
      importanceFilter,
      hidePrevious: true,
    };
    if (currencyFilter.trim()) {
      config.currencyFilter = currencyFilter;
    }
    script.innerHTML = JSON.stringify(config);

    // Clear the skeleton once TradingView inserts its iframe. Show the error
    // only if no iframe appears at all within the timeout.
    // TradingView inserts its iframe next to the script tag (inside container).
    const observer = new MutationObserver(() => {
      if (container.querySelector('iframe')) {
        setStatus('ready');
        observer.disconnect();
      }
    });
    observer.observe(container, { childList: true, subtree: true });

    script.onerror = () => setStatus('error');
    container.appendChild(script);

    const failTimer = window.setTimeout(() => {
      if (!container.querySelector('iframe')) setStatus('error');
      else setStatus('ready');
      observer.disconnect();
    }, 15000);

    return () => {
      window.clearTimeout(failTimer);
      observer?.disconnect();
      container.replaceChildren();
    };
  }, [colorTheme, importanceFilter, currencyFilter, reloadNonce]);

  if (status === 'error') {
    return (
      <div
        className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl px-6 py-12 text-center"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <span
          className="flex h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
        >
          <WifiOff className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-base font-semibold">Unable to load live economic feed</h2>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Check your internet connection or allow TradingView embeds in your browser content settings, then try again.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="btn-press mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry Feed</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full min-h-[460px] flex-col overflow-hidden sm:min-h-[600px]"
      style={{ colorScheme: 'normal' }}
    >
      <div
        className="hidden border-b px-4 pb-2.5 text-[11px] font-medium tracking-wide uppercase md:grid md:grid-cols-[20%_31%_21%_14%_14%]"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <span>Time &amp; Region</span>
        <span>Event</span>
        <span className="text-center">Actual</span>
        <span className="text-right">Forecast</span>
        <span className="text-right">Previous</span>
      </div>

      <div
        className="flex items-center justify-between border-b pb-2 text-[11px] font-medium md:hidden"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <span>Time · Event</span>
        <span>Actual / Forecast / Previous</span>
      </div>

      <div className="relative flex-1">
        {status === 'loading' && (
          <div
            className="pointer-events-none absolute inset-0 z-10 flex flex-col gap-3 py-2"
            style={{ backgroundColor: 'var(--bg-app)' }}
            aria-hidden="true"
          >
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="motion-shimmer-organic h-12 w-full rounded-xl"
                style={{ opacity: 1 - i * 0.08 }}
              />
            ))}
          </div>
        )}

        <div
          ref={containerRef}
          className="tradingview-widget-container h-full min-h-[420px] w-full sm:min-h-[560px]"
          style={{ colorScheme: 'normal' }}
        />
      </div>
    </div>
  );
}
