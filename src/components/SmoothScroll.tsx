import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function findScrollableAncestor(
  target: EventTarget | null,
  deltaY: number
): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      const canScroll = node.scrollHeight > node.clientHeight + 1;
      if (canScroll) {
        const atTop = node.scrollTop <= 0;
        const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
          return node;
        }
      }
    }
    node = node.parentElement;
  }
  return null;
}

function normalizeDeltaY(e: WheelEvent): number {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) return e.deltaY * 18;
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) return e.deltaY * window.innerHeight;
  return e.deltaY;
}

/**
 * Adds frame-rate-independent inertial smoothing for discrete desktop mouse wheels
 * while preserving native trackpad physics, touch scrolling, nested scrollables,
 * zoom gestures, and reduced-motion preferences.
 */
export function SmoothScroll() {
  const { pathname } = useLocation();

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    let rafId: number | null = null;
    let lastTime = 0;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let active = false;

    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      active = false;
      currentY = window.scrollY;
      targetY = window.scrollY;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const maxScroll = getMaxScroll();
      targetY = Math.min(maxScroll, Math.max(0, targetY));

      // Frame-rate-independent exponential damping (consistent across 60/120/144Hz).
      const alpha = 1 - Math.exp(-10.5 * dt);
      currentY += (targetY - currentY) * alpha;

      if (Math.abs(targetY - currentY) < 0.6) {
        window.scrollTo({ top: targetY, behavior: 'instant' as ScrollBehavior });
        rafId = null;
        active = false;
        currentY = targetY;
        return;
      }

      window.scrollTo({ top: currentY, behavior: 'instant' as ScrollBehavior });
      rafId = window.requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (reducedMotion.matches || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      // Leave horizontal trackpad gestures untouched.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      const deltaY = normalizeDeltaY(e);
      if (deltaY === 0) return;

      // Skip nested scrollable containers (tables, dialogs, sidebars, textareas).
      if (findScrollableAncestor(e.target, deltaY)) {
        stop();
        return;
      }

      // Let native trackpads keep their own hardware momentum; smooth discrete wheel notches.
      const isLikelyTrackpad =
        e.deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(e.deltaY) < 40 && !Number.isInteger(e.deltaY);
      if (isLikelyTrackpad) {
        stop();
        return;
      }

      e.preventDefault();

      const maxScroll = getMaxScroll();
      if (!active) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }

      targetY = Math.min(maxScroll, Math.max(0, targetY + deltaY));

      if (!active) {
        active = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    // Sync immediately when scrollbar, keyboard, or programmatic anchor scroll runs.
    const onScroll = () => {
      if (!active) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const onCancel = () => stop();

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', onCancel, { passive: true });
    window.addEventListener('keydown', onCancel, { passive: true });
    window.addEventListener('resize', onCancel, { passive: true });
    window.addEventListener('axivon:cancel-smooth-scroll', onCancel);

    return () => {
      stop();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', onCancel);
      window.removeEventListener('keydown', onCancel);
      window.removeEventListener('resize', onCancel);
      window.removeEventListener('axivon:cancel-smooth-scroll', onCancel);
    };
  }, [pathname]);

  return null;
}
