import { useEffect, useState } from 'react';

export function ReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId: number | null = null;

    function updateProgress() {
      rafId = null;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100));
      setProgress(next);
    }

    function scheduleUpdate() {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateProgress);
    }

    updateProgress();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px]"
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
    >
      <div
        className="h-full origin-left"
        style={{
          width: '100%',
          transform: `scaleX(${progress / 100})`,
          background:
            'linear-gradient(90deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 70%, var(--signal)) 28%, var(--signal) 65%, color-mix(in srgb, var(--signal) 45%, var(--highlight)) 85%, var(--highlight) 100%)',
        }}
      />
    </div>
  );
}
