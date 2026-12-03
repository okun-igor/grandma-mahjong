import { type Layout, freeTiles } from "./layout";
import type { Pair, Tiles } from "./generator";
import { type Rng, makeRng } from "./rng";
import { groupOf } from "./tiles";

/** Every pair of free tiles that match. */
export function availableMatches(layout: Layout, tiles: Tiles): Pair[] {
  const free = freeTiles(layout, (i) => tiles[i] !== null);
  const out: Pair[] = [];
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++)
      if (groupOf(tiles[free[i]]!) === groupOf(tiles[free[j]]!)) out.push([free[i], free[j]]);
  return out;
}

/** Matches in the order worth trying: pairs that can never hurt first (every
 *  remaining tile of that kind is free), then pairs that sit higher, since
 *  those uncover the most. `rng` breaks ties differently on each restart. */
function orderedMatches(layout: Layout, tiles: Tiles, rng: Rng): { moves: Pair[]; safe: boolean } {
  const all = availableMatches(layout, tiles);
  if (all.length < 2) return { moves: all, safe: false };
  const remaining = new Map<string, number>();
  const free = new Map<string, Set<number>>();
  for (const t of tiles) if (t !== null) remaining.set(groupOf(t), (remaining.get(groupOf(t)) ?? 0) + 1);
  for (const [a, b] of all) {
    const g = groupOf(tiles[a]!);
    if (!free.has(g)) free.set(g, new Set());
    free.get(g)!.add(a).add(b);
  }
  const safe = all.find(([a]) => {
    const g = groupOf(tiles[a]!);
    return free.get(g)!.size === remaining.get(g);
  });
  if (safe) return { moves: [safe], safe: true };
  const score = ([a, b]: Pair) => layout.positions[a].z + layout.positions[b].z + rng() * 1.5;
  return { moves: all.map((m) => ({ m, s: score(m) })).sort((x, y) => y.s - x.s).map((x) => x.m), safe: false };
}

/** Depth-first search for a line that clears the board, restarted a few times
 *  with a different move order. Gives up after `budget` positions in total and
 *  returns null (unknown), so it never stalls the UI. */
export function solve(layout: Layout, start: Tiles, budget = 60000, restarts = 20): Pair[] | null {
  const rng = makeRng(start.reduce((h, t, i) => (t === null ? h : (h * 31 + i) | 0), 7));
  for (let r = 0; r < restarts; r++) {
    const line = attempt(layout, start, Math.ceil(budget / restarts), rng);
    if (line) return line;
  }
  return null;
}

function attempt(layout: Layout, start: Tiles, budget: number, rng: Rng): Pair[] | null {
  const tiles = start.slice();
  const dead = new Set<string>();
  const line: Pair[] = [];
  let nodes = 0;
  let left = tiles.filter((t) => t !== null).length;

  const search = (): boolean => {
    if (left === 0) return true;
    if (++nodes > budget) return false;
    const key = tiles.map((t) => (t === null ? "0" : "1")).join("");
    if (dead.has(key)) return false;
    for (const [a, b] of orderedMatches(layout, tiles, rng).moves) {
      const ka = tiles[a], kb = tiles[b];
      tiles[a] = tiles[b] = null;
      left -= 2;
      line.push([a, b]);
      if (search()) return true;
      line.pop();
      left += 2;
      tiles[a] = ka;
      tiles[b] = kb;
      if (nodes > budget) return false;
    }
    dead.add(key);
    return false;
  };

  return search() ? line : null;
}

/** The pair to show for a hint: the first move of a winning line when one is
 *  found in time, otherwise any match, otherwise null (stuck). */
export function hint(layout: Layout, tiles: Tiles): Pair | null {
  const line = solve(layout, tiles);
  if (line && line.length) return line[0];
  return availableMatches(layout, tiles)[0] ?? null;
}
