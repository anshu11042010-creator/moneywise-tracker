import { useEffect, useState } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns false on the initial paint and flips to true on the next animation frame
 * so CSS width transitions smoothly from 0% to target percentage on page load.
 */
export function useMountProgress(): boolean {
  const [ready, setReady] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (ready) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setReady(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [ready]);

  return ready;
}
