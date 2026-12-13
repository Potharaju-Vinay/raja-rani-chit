import { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  value: number;
  reduceMotion: boolean;
}

export function AnimatedCounter({ value, reduceMotion }: AnimatedCounterProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousRef = useRef(value);

  useEffect(() => {
    const startVal = previousRef.current;
    if (startVal === value) return;
    if (reduceMotion) {
      previousRef.current = value;
      setDisplayValue(value);
      return;
    }

    const duration = 650;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        previousRef.current = value;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, reduceMotion]);

  return <span>{displayValue.toLocaleString()}</span>;
}
