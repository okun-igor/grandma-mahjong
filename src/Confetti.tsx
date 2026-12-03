import { useEffect, useRef } from "preact/hooks";

const COLORS = ["#ffd43b", "#ff6b6b", "#4dabf7", "#69db7c", "#f783ac", "#ffa94d", "#fffaf0"];

/** A few seconds of falling paper when she wins. Skipped when Windows asks for less motion. */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = canvas.getContext("2d")!;
    const w = (canvas.width = innerWidth);
    const h = (canvas.height = innerHeight);
    const bits = Array.from({ length: 160 }, () => ({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.6,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2 + Math.random() * 3.5,
      size: 8 + Math.random() * 10,
      spin: Math.random() * Math.PI,
      vs: (Math.random() - 0.5) * 0.25,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const age = now - start;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (5500 - age) / 1200));
      for (const b of bits) {
        b.x += b.vx + Math.sin((age + b.spin * 500) / 400) * 0.8;
        b.y += b.vy;
        b.spin += b.vs;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.spin);
        g.fillStyle = b.color;
        g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        g.restore();
      }
      if (age < 5500) frame = requestAnimationFrame(draw);
      else g.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} class="confetti" aria-hidden="true" />;
}
