import { useEffect, useRef, type RefObject } from 'react';

/**
 * Tracks whether a minigame canvas is near or inside the viewport so heavy
 * idle animation loops pause automatically offscreen on mobile and tablet devices.
 */
export function useCanvasInView(
  targetRef: RefObject<Element | null>,
  rootMargin = '180px'
): RefObject<boolean> {
  const inViewRef = useRef(true);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          inViewRef.current = entry.isIntersecting;
        }
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [targetRef, rootMargin]);

  return inViewRef;
}
