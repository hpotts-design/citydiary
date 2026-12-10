import { useEffect, useState } from 'react';

/** True when the visitor's system asks for less motion. Animations then snap instead of easing. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Frame-rate independent easing factor for lerping toward a target. */
export function easeFactor(delta: number, speed: number, reduced: boolean): number {
  return reduced ? 1 : 1 - Math.exp(-delta * speed);
}
