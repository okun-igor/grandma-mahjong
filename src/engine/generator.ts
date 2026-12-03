import { type Layout, freeTiles } from "./layout";
import { type Rng, makeRng, shuffled } from "./rng";
import { KINDS, type Kind } from "./tiles";

export type Pair = [number, number];
export type Tiles = (Kind | null)[];

/** One attempt to empty the shape by taking two random free positions at a
 *  time. Freedom depends only on which positions are filled, so the order
 *  found here is a winning line whatever tiles are painted on it. */
function tryPlan(layout: Layout, filled: boolean[], rng: Rng): Pair[] | null {
  const present = filled.slice();
  let left = present.filter(Boolean).length;
  const plan: Pair[] = [];
  while (left > 0) {
    const free = freeTiles(layout, (i) => present[i]);
    if (free.length < 2) return null;
    const a = free.splice(Math.floor(rng() * free.length), 1)[0];
    const b = free[Math.floor(rng() * free.length)];
    present[a] = present[b] = false;
    plan.push([a, b]);
    left -= 2;
  }
  return plan;
}

export function planRemoval(layout: Layout, filled: boolean[], rng: Rng, tries = 500): Pair[] | null {
  for (let t = 0; t < tries; t++) {
    const plan = tryPlan(layout, filled, rng);
    if (plan) return plan;
  }
  return null;
}

/** Kinds for n pairs: each kind is used for two pairs (four tiles) where it fits. */
function kindsForPairs(n: number, rng: Rng): Kind[] {
  const order = shuffled(KINDS, rng);
  if (n > order.length * 2) throw new Error("Layout has more tiles than the tile set");
  const out: Kind[] = [];
  for (let i = 0; out.length < n; i++) out.push(order[Math.floor(i / 2)]);
  return shuffled(out, rng);
}

export interface Deal { tiles: Tiles; solution: Pair[] }

/** A new, solvable deal for the layout. */
export function deal(layout: Layout, seed: number): Deal {
  const n = layout.positions.length;
  if (n % 2) throw new Error("Layout must have an even number of tiles");
  const rng = makeRng(seed);
  const solution = planRemoval(layout, new Array(n).fill(true), rng);
  if (!solution) throw new Error(`No removal order found for layout ${layout.id}`);
  const kinds = kindsForPairs(solution.length, rng);
  const tiles: Tiles = new Array(n).fill(null);
  solution.forEach(([a, b], i) => (tiles[a] = tiles[b] = kinds[i]));
  return { tiles, solution };
}

/** Re-deal the tiles still on the board so they can be cleared again.
 *  Returns null when the remaining shape itself can't be cleared
 *  (for example, two tiles left, one on top of the other). */
export function redeal(layout: Layout, tiles: Tiles, rng: Rng): Deal | null {
  const solution = planRemoval(layout, tiles.map((t) => t !== null), rng);
  if (!solution) return null;
  // Tiles leave the board in matching pairs, so each group has an even count left.
  const sorted = (tiles.filter((t) => t !== null) as Kind[]).sort();
  const pairKinds: Kind[] = [];
  for (let i = 0; i < sorted.length; i += 2) pairKinds.push(sorted[i]);
  const kinds = shuffled(pairKinds, rng);
  const next: Tiles = new Array(tiles.length).fill(null);
  solution.forEach(([a, b], i) => (next[a] = next[b] = kinds[i]));
  return { tiles: next, solution };
}
