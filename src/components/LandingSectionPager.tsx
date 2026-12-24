import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const HEADER_OFFSET_PX = 76;

function getTargetY(el: HTMLElement): number {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const top = window.scrollY + el.getBoundingClientRect().top;
  if (el.classList.contains('landing-snap-footer')) {
    return Math.min(maxScroll, Math.max(0, top + el.offsetHeight - window.innerHeight));
  }
  if (!el.id || el.id === 'hero') return 0;
  return Math.min(maxScroll, Math.max(0, top - HEADER_OFFSET_PX));
}

export function LandingSectionPager() {
  const rafRef = useRef<number | null>(null);
  const { hash } = useLocation();

  function animateToElement(el: HTMLElement, durationMs = 780) {
    window.dispatchEvent(new Event('axivon:cancel-smooth-scroll'));
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targetY = getTargetY(el);
    if (reduceMotion) {
      window.scrollTo({ top: targetY, behavior: 'auto' });
      return;
    }

    const startY = window.scrollY;
    const distance = targetY - startY;
    if (Math.abs(distance) < 2) return;

    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out quartic glide
      const eased = 1 - Math.pow(1 - t, 4);
      window.scrollTo({ top: startY + distance * eased, behavior: 'instant' as ScrollBehavior });
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    }

    rafRef.current = window.requestAnimationFrame(tick);
  }

  // Smooth scroll-in slide reveals for landing sections
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.landing-screen'));
    if (sections.length === 0) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      for (const section of sections) {
        section.setAttribute('data-in-view', 'true');
      }
      return;
    }

    document.documentElement.classList.add('js-scroll-ready');

    // Reveal sections already visible or above the fold immediately
    const vh = window.innerHeight;
    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        section.setAttribute('data-in-view', 'true');
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-in-view', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -40px 0px',
      }
    );

    for (const section of sections) {
      if (section.getAttribute('data-in-view') !== 'true') {
        observer.observe(section);
      }
    }

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove('js-scroll-ready');
    };
  }, []);

  useEffect(() => {
    if (!hash) return;
    const targetId = hash.slice(1);
    const targetEl = targetId ? document.getElementById(targetId) : null;
    if (!targetEl) return;
    const timer = window.setTimeout(() => {
      targetEl.setAttribute('data-in-view', 'true');
      animateToElement(targetEl);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [hash]);

  useEffect(() => {
    function onHashClick(e: MouseEvent) {
      const link = (e.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      const rawHref = link.getAttribute('href') ?? '';
      const hashIdx = rawHref.indexOf('#');
      if (hashIdx === -1) return;
      const pathPart = rawHref.slice(0, hashIdx);
      if (pathPart && pathPart !== '/' && pathPart !== window.location.pathname) return;
      const targetId = rawHref.slice(hashIdx + 1);
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) return;

      e.preventDefault();
      window.history.replaceState(null, '', `#${targetId}`);
      targetEl.setAttribute('data-in-view', 'true');
      animateToElement(targetEl);
    }

    function cancelAnimation() {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    }

    window.addEventListener('wheel', cancelAnimation, { passive: true });
    window.addEventListener('touchstart', cancelAnimation, { passive: true });
    document.addEventListener('click', onHashClick);

    return () => {
      cancelAnimation();
      window.removeEventListener('wheel', cancelAnimation);
      window.removeEventListener('touchstart', cancelAnimation);
      document.removeEventListener('click', onHashClick);
    };
  }, []);

  return null;
}
