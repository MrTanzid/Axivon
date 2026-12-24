import { useState } from 'react';
import { CHART_PLATFORM_EMBED_PATH } from '../data/chartPlatform';

export function ChartsPage() {
  const [loaded, setLoaded] = useState(false);

  return (
    <section
      aria-label="Pravex Charting Platform"
      className="relative h-full min-h-0 w-full overflow-hidden"
      style={{ backgroundColor: '#0b0d10' }}
    >
      {!loaded && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
          <span>Loading charting platform...</span>
        </div>
      )}
      <iframe
        src={CHART_PLATFORM_EMBED_PATH}
        title="Pravex Charting Platform — XAUUSD 15m"
        className="h-full w-full border-0"
        allow="clipboard-read; clipboard-write; fullscreen"
        onLoad={() => setLoaded(true)}
      />
    </section>
  );
}
