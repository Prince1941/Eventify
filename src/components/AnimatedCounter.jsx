import { useEffect, useState } from 'react';

/**
 * Smoothly animates integer dashboard statistics on mount/update
 * while respecting prefers-reduced-motion and non-numeric strings.
 */
export default function AnimatedCounter({ value, duration = 650 }) {
  const numericValue =
    typeof value === 'number' && Number.isFinite(value)
      ? value
      : typeof value === 'string' && /^\d+$/.test(value.trim())
        ? Number(value.trim())
        : null;

  const [animatedValue, setAnimatedValue] = useState(0);

  const reducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (numericValue === null || reducedMotion || numericValue === 0) {
      return undefined;
    }

    let rafId = null;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - (1 - elapsed) ** 3;
      setAnimatedValue(Math.round(numericValue * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [numericValue, reducedMotion, duration]);

  if (numericValue === null) {
    return <span>{value}</span>;
  }

  const displayValue =
    reducedMotion || numericValue === 0 ? numericValue : animatedValue;

  return (
    <span className="tabular-nums">
      {Number(displayValue || 0).toLocaleString()}
    </span>
  );
}
