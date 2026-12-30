import { useEffect, useRef } from "react";
import { formatNumber } from "./format";

interface CountUpProps {
  value: number;
  decimals: number;
  active: boolean;
  animate: boolean;
}

const DELAY_MS = 350;
const DURATION_MS = 1700;

/** Counts up to `value` each time its card becomes active. Assistive tech only ever gets the final number. */
export function CountUp({ value, decimals, active, animate }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !active || !animate) return;
    let frame = 0;
    const start = performance.now() + DELAY_MS;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      el.textContent = formatNumber(value * (1 - (1 - k) ** 4), decimals);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    step(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = formatNumber(value, decimals);
    };
  }, [value, decimals, active, animate]);

  return (
    <>
      <span className="sr-only">{formatNumber(value, decimals)}</span>
      <span ref={ref} aria-hidden="true">
        {formatNumber(value, decimals)}
      </span>
    </>
  );
}
