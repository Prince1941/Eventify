import { Component, useEffect, useState } from 'react';

/**
 * Checks browser WebGL capability, reduced-motion preference, and viewport size
 * so 3D scenes adapt gracefully and render accessible static fallbacks when needed.
 */
export function useSceneCapabilities() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 640;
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

    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);

    return () => {
      mq?.removeEventListener?.('change', handleMotionChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return {
    prefersReducedMotion,
    isMobile,
    supportsWebGL,
    canRender3D: supportsWebGL && !prefersReducedMotion,
  };
}

/**
 * Error boundary isolating WebGL / Three.js Canvas errors so any GPU/context loss
 * falls back cleanly to standard UI without crashing routes.
 */
export class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Fallback rendered cleanly
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}
