"use client";

import { useEffect, useRef } from "react";

const BLOBS = [
  { color: "217, 72, 30", phase: 0.2, speed: 0.72, radius: 46, orbit: 16 },
  { color: "245, 158, 11", phase: 1.7, speed: 0.58, radius: 40, orbit: 20 },
  { color: "251, 113, 133", phase: 3.1, speed: 0.81, radius: 36, orbit: 18 },
  { color: "15, 118, 110", phase: 4.6, speed: 0.64, radius: 42, orbit: 14 },
] as const;

export function SiriOrb({
  level,
  reducedMotion,
  size = 168,
}: {
  level: number;
  reducedMotion: boolean;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    const started = performance.now();

    const draw = (now: number) => {
      const t = (now - started) / 1000;
      const energy = Math.max(0.08, Math.min(1, levelRef.current));
      const cx = size / 2;
      const cy = size / 2;
      ctx.clearRect(0, 0, size, size);

      const halo = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.48);
      halo.addColorStop(0, `rgba(217, 72, 30, ${0.18 + energy * 0.16})`);
      halo.addColorStop(0.55, `rgba(15, 118, 110, ${0.08 + energy * 0.1})`);
      halo.addColorStop(1, "rgba(247, 245, 240, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (const blob of BLOBS) {
        const motion = reducedMotion ? 0 : 1;
        const wobble = Math.sin(t * blob.speed + blob.phase) * blob.orbit * (0.35 + energy * 0.9) * motion;
        const wobbleY = Math.cos(t * blob.speed * 0.86 + blob.phase) * blob.orbit * (0.3 + energy) * motion;
        const x = cx + wobble;
        const y = cy + wobbleY;
        const radius = blob.radius * (0.86 + energy * 0.38) * (reducedMotion ? 1 : 1 + Math.sin(t * 1.4 + blob.phase) * 0.06);
        const gradient = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
        gradient.addColorStop(0, `rgba(${blob.color}, ${0.55 + energy * 0.28})`);
        gradient.addColorStop(0.45, `rgba(${blob.color}, ${0.28 + energy * 0.18})`);
        gradient.addColorStop(1, `rgba(${blob.color}, 0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          radius * (1.08 + energy * 0.12),
          radius * (0.78 + energy * 0.18),
          reducedMotion ? blob.phase : t * 0.35 + blob.phase,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();

      const core = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, 34 + energy * 10);
      core.addColorStop(0, "rgba(255, 248, 242, 0.95)");
      core.addColorStop(0.35, `rgba(251, 113, 133, ${0.55 + energy * 0.2})`);
      core.addColorStop(0.7, `rgba(217, 72, 30, ${0.42 + energy * 0.2})`);
      core.addColorStop(1, "rgba(15, 118, 110, 0.08)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + energy * 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(217, 72, 30, ${0.28 + energy * 0.4})`;
      ctx.lineWidth = 1.4 + energy * 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 52 + energy * 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(15, 118, 110, ${0.18 + energy * 0.28})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 62 + energy * 8, 0, Math.PI * 2);
      ctx.stroke();

      if (!reducedMotion) {
        raf = window.requestAnimationFrame(draw);
      }
    };

    if (reducedMotion) draw(performance.now());
    else raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
    // Level is read from a ref during animation; reduced motion redraws when the level changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, size, reducedMotion ? level : 0]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      className="mx-auto block"
    />
  );
}
