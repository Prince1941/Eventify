import { useEffect, useState } from 'react';

/**
 * Checks WebGL availability, reduced-motion preference, and viewport size
 * so 3D scenes lazy-load safely and degrade gracefully on mobile or static mode.
 */
export function useSceneCapabilities() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [viewportWidth, setViewportWidth] = useState(() => {
    if (typeof window === 'undefined') return 1280;
    return window.innerWidth;
  });

  const [supportsWebGL] = useState(() => {
    if (typeof document === 'undefined') return false;
    try {
      const canvas = document.createElement('canvas');
      return Boolean(
        canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const handleMotionChange = (e) => setPrefersReducedMotion(e.matches);
    mq?.addEventListener?.('change', handleMotionChange);

    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);

    return () => {
      mq?.removeEventListener?.('change', handleMotionChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const isMobile = viewportWidth < 640;
  const isCompactViewport = viewportWidth < 1024;

  return {
    prefersReducedMotion,
    isMobile,
    isCompactViewport,
    supportsWebGL,
    canRender3D: supportsWebGL && !prefersReducedMotion && !isMobile,
  };
}
