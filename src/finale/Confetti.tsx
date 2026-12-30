import { useEffect, useRef } from "react";
import styles from "./SeasonFinale.module.css";

const COLORS = ["#f5c044", "#ffe9a6", "#ffffff", "#3ddc97", "#ff5d5d", "#2447d8"];
const COUNT = 170;

/** One burst from the middle of the card. */
export function Confetti({ delayMs }: { delayMs: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    let bits = Array.from({ length: COUNT }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.7;
      const speed = 350 + Math.random() * 850;
      return {
        x: w / 2,
        y: h / 2,
        vx: Math.cos(angle) * speed * 0.75,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        angle: Math.random() * 6,
        spin: (Math.random() - 0.5) * 11,
        phase: Math.random() * 6,
      };
    });

    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      ctx.clearRect(0, 0, w, h);
      bits = bits.filter((b) => b.y < h + 30);
      for (const b of bits) {
        b.phase += dt * 3;
        b.vx *= 1 - 1.5 * dt;
        b.vy += (700 - b.vy * 1.9) * dt;
        b.x += (b.vx + Math.sin(b.phase) * 32) * dt;
        b.y += b.vy * dt;
        b.angle += b.spin * dt;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.scale(1, Math.cos(b.phase * 2.2));
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
        ctx.restore();
      }
      if (bits.length > 0) frame = requestAnimationFrame(draw);
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(draw);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [delayMs]);

  return <canvas ref={ref} className={styles.confetti} aria-hidden="true" />;
}
