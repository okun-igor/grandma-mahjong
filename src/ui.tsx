import type { Layout } from "./engine/layout";

const ICONS = {
  undo: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
  hint: [
    "M9 18h6",
    "M10 22h4",
    "M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14",
  ],
  shuffle: [
    "m18 14 4 4-4 4",
    "m18 2 4 4-4 4",
    "M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22",
    "M2 6h1.972a4 4 0 0 1 3.6 2.2",
    "M22 18h-6.041a4 4 0 0 1-3.3-1.7l-.327-.517",
  ],
  plus: ["M5 12h14", "M12 5v14"],
  soundOn: [
    "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
    "M16 9a5 5 0 0 1 0 6",
    "M19.364 18.364a9 9 0 0 0 0-12.728",
  ],
  soundOff: [
    "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
    "M22 9l-6 6",
    "M16 9l6 6",
  ],
  star: ["M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"],
};

/** One line-icon style for every button. */
export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {ICONS[name].map((d) => <path d={d} />)}
    </svg>
  );
}

/** A small picture of a layout: one rounded block per tile, lighter the higher it sits. */
export function LayoutPreview({ layout }: { layout: Layout }) {
  const maxZ = Math.max(...layout.positions.map((p) => p.z));
  const lift = 0.35;
  const fills = ["#cdbb82", "#dfd09c", "#efe4bd", "#fffaf0"];
  const tiles = layout.positions.map((p, i) => ({ p, i })).sort((a, b) => a.p.z - b.p.z || a.p.y - b.p.y || a.p.x - b.p.x);
  return (
    <svg class="preview" viewBox={`-0.3 -0.3 ${layout.width + maxZ * lift + 0.6} ${layout.height * 1.25 + maxZ * lift + 0.6}`} aria-hidden="true">
      {tiles.map(({ p, i }) => (
        <rect key={i} x={p.x + (maxZ - p.z) * lift} y={p.y * 1.25 + (maxZ - p.z) * lift}
          width="2" height="2.5" rx="0.3" fill={fills[p.z] ?? fills[3]} stroke="#5d5230" stroke-width="0.12" />
      ))}
    </svg>
  );
}
