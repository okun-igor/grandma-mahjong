/** Board shapes. Positions sit on a half-tile grid: a tile at (x, y) covers
 *  x..x+2 and y..y+2, so neighbours in a row are 2 apart. */
export interface Pos { x: number; y: number; z: number }

export interface Layout {
  id: string;
  name: string;
  positions: Pos[];
  /** For each position: ids of positions that lie on top of it, and beside it. */
  above: number[][];
  left: number[][];
  right: number[][];
  width: number;
  height: number;
}

export function makeLayout(id: string, name: string, positions: Pos[]): Layout {
  const touches = (a: number, b: number) => Math.abs(a - b) < 2;
  const rel = (test: (p: Pos, q: Pos) => boolean) =>
    positions.map((p) => positions.flatMap((q, j) => (test(p, q) ? [j] : [])));
  return {
    id,
    name,
    positions,
    above: rel((p, q) => q.z === p.z + 1 && touches(p.x, q.x) && touches(p.y, q.y)),
    left: rel((p, q) => q.z === p.z && q.x === p.x - 2 && touches(p.y, q.y)),
    right: rel((p, q) => q.z === p.z && q.x === p.x + 2 && touches(p.y, q.y)),
    width: Math.max(...positions.map((p) => p.x)) + 2,
    height: Math.max(...positions.map((p) => p.y)) + 2,
  };
}

/** A tile is free when nothing lies on it and its left or right side is open. */
export function isFree(layout: Layout, has: (i: number) => boolean, i: number): boolean {
  if (!has(i)) return false;
  if (layout.above[i].some(has)) return false;
  return !layout.left[i].some(has) || !layout.right[i].some(has);
}

export function freeTiles(layout: Layout, has: (i: number) => boolean): number[] {
  const out: number[] = [];
  for (let i = 0; i < layout.positions.length; i++) if (isFree(layout, has, i)) out.push(i);
  return out;
}

/** A block of cols x rows tiles whose top-left tile is at (x, y) on level z. */
function block(x: number, y: number, cols: number, rows: number, z: number): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) out.push({ x: x + c * 2, y: y + r * 2, z });
  return out;
}

export const LAYOUTS: Layout[] = [
  // 82 tiles: a stepped pyramid, 10 wide and 5 deep.
  makeLayout("pyramid", "Пирамида", [
    ...block(0, 0, 10, 5, 0),
    ...block(2, 2, 8, 3, 1),
    ...block(4, 4, 6, 1, 2),
    ...block(8, 4, 2, 1, 3),
  ]),
  // 86 tiles: two towers joined by a low span.
  makeLayout("bridge", "Мост", [
    ...block(0, 0, 4, 5, 0),
    ...block(14, 0, 4, 5, 0),
    ...block(8, 3, 3, 1, 0),
    ...block(8, 5, 3, 1, 0),
    ...block(1, 1, 3, 4, 1),
    ...block(15, 1, 3, 4, 1),
    ...block(2, 2, 2, 3, 2),
    ...block(16, 2, 2, 3, 2),
    ...block(3, 3, 1, 2, 3),
    ...block(17, 3, 1, 2, 3),
  ]),
  // 88 tiles: a wide field with two hills.
  makeLayout("hills", "Два холма", [
    ...block(0, 0, 12, 5, 0),
    ...block(2, 2, 4, 3, 1),
    ...block(14, 2, 4, 3, 1),
    ...block(4, 4, 2, 1, 2),
    ...block(16, 4, 2, 1, 2),
  ]),
];

export function layoutById(id: string): Layout {
  const l = LAYOUTS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown layout: ${id}`);
  return l;
}
