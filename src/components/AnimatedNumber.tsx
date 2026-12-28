"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const start = shown;
    const delta = value - start;
    if (delta === 0) return;
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 520);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(start + delta * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // shown is intentionally omitted so a new target always starts from the last painted value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);

  const rounded = Math.round(shown);
  return <span className="font-mono tabular-nums">{format ? format(rounded) : rounded.toLocaleString("en-IN")}</span>;
}
