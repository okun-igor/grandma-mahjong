import { deal, redeal, type Tiles } from "./generator";
import { isFree, layoutById } from "./layout";
import { makeRng } from "./rng";
import { availableMatches } from "./solver";
import { type Kind, matches } from "./tiles";

export type Move =
  | { t: "match"; a: number; b: number; ka: Kind; kb: Kind }
  | { t: "shuffle"; before: Tiles };

export interface GameState {
  v: 1;
  layoutId: string;
  seed: number;
  tiles: Tiles;
  selected: number | null;
  history: Move[];
  /** Shuffles done so far (also makes each shuffle's randomness different). */
  shuffles: number;
}

export type SelectResult = "empty" | "blocked" | "selected" | "deselected" | "matched";

export function newGame(layoutId: string, seed: number): GameState {
  const { tiles } = deal(layoutById(layoutId), seed);
  return { v: 1, layoutId, seed, tiles, selected: null, history: [], shuffles: 0 };
}

/** A click on a tile. Never fails: a wrong click only changes the selection. */
export function select(s: GameState, i: number): { state: GameState; result: SelectResult } {
  const layout = layoutById(s.layoutId);
  if (s.tiles[i] == null) return { state: s, result: "empty" };
  if (!isFree(layout, (j) => s.tiles[j] !== null, i)) return { state: s, result: "blocked" };
  if (s.selected === i) return { state: { ...s, selected: null }, result: "deselected" };
  const sel = s.selected;
  if (sel !== null && matches(s.tiles[sel]!, s.tiles[i]!)) {
    const tiles = s.tiles.slice();
    const move: Move = { t: "match", a: sel, b: i, ka: tiles[sel]!, kb: tiles[i]! };
    tiles[sel] = tiles[i] = null;
    return { state: { ...s, tiles, selected: null, history: [...s.history, move] }, result: "matched" };
  }
  return { state: { ...s, selected: i }, result: "selected" };
}

export function canUndo(s: GameState): boolean {
  return s.history.length > 0;
}

export function undo(s: GameState): GameState {
  const move = s.history[s.history.length - 1];
  if (!move) return s;
  const history = s.history.slice(0, -1);
  if (move.t === "shuffle") return { ...s, tiles: move.before, selected: null, history };
  const tiles = s.tiles.slice();
  tiles[move.a] = move.ka;
  tiles[move.b] = move.kb;
  return { ...s, tiles, selected: null, history };
}

/** Re-deal the remaining tiles into a clearable order. Returns the same state
 *  when the remaining shape can't be cleared (the player should undo instead). */
export function shuffle(s: GameState): GameState {
  const rng = makeRng(s.seed + 7919 * (s.shuffles + 1));
  const next = redeal(layoutById(s.layoutId), s.tiles, rng);
  if (!next) return s;
  return {
    ...s,
    tiles: next.tiles,
    selected: null,
    history: [...s.history, { t: "shuffle", before: s.tiles }],
    shuffles: s.shuffles + 1,
  };
}

export function tilesLeft(s: GameState): number {
  return s.tiles.filter((t) => t !== null).length;
}

export function isWon(s: GameState): boolean {
  return tilesLeft(s) === 0;
}

export function isStuck(s: GameState): boolean {
  return !isWon(s) && availableMatches(layoutById(s.layoutId), s.tiles).length === 0;
}
