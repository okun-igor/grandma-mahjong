import { describe, expect, it } from "vitest";
import { deal } from "../src/engine/generator";
import { isStuck, isWon, newGame, select, shuffle, tilesLeft, undo, type GameState } from "../src/engine/game";
import { LAYOUTS } from "../src/engine/layout";
import { availableMatches, hint, solve } from "../src/engine/solver";

describe("layouts", () => {
  for (const l of LAYOUTS) {
    it(`${l.id} is well formed`, () => {
      const n = l.positions.length;
      expect(n % 2).toBe(0);
      expect(n).toBeGreaterThanOrEqual(72);
      expect(n).toBeLessThanOrEqual(108);
      expect(new Set(l.positions.map((p) => `${p.x},${p.y},${p.z}`)).size).toBe(n);
      expect(Math.max(...l.positions.map((p) => p.z))).toBeLessThanOrEqual(3);
      // No two tiles on a level overlap, and every raised tile rests on something.
      l.positions.forEach((p, i) => {
        l.positions.forEach((q, j) => {
          if (i < j && p.z === q.z) expect(Math.abs(p.x - q.x) >= 2 || Math.abs(p.y - q.y) >= 2).toBe(true);
        });
        if (p.z > 0) expect(l.above.some((ids, j) => l.positions[j].z === p.z - 1 && ids.includes(i))).toBe(true);
      });
    });
  }
});

describe("deals", () => {
  it("10,000 deals each replay to a win", () => {
    const perLayout = Math.ceil(10000 / LAYOUTS.length);
    for (const l of LAYOUTS) {
      for (let seed = 1; seed <= perLayout; seed++) {
        const { tiles, solution } = deal(l, seed);
        const counts = new Map<string, number>();
        tiles.forEach((t) => counts.set(t!, (counts.get(t!) ?? 0) + 1));
        for (const c of counts.values()) expect(c === 2 || c === 4).toBe(true);
        let s: GameState = { v: 1, layoutId: l.id, seed, tiles, selected: null, history: [], shuffles: 0 };
        for (const [a, b] of solution) {
          expect(select(s, a).result).toBe("selected");
          s = select(s, a).state;
          const r = select(s, b);
          expect(r.result).toBe("matched");
          s = r.state;
        }
        expect(isWon(s)).toBe(true);
      }
    }
  });

  it("the same seed gives the same deal", () => {
    expect(newGame("pyramid", 42).tiles).toEqual(newGame("pyramid", 42).tiles);
    expect(newGame("pyramid", 42).tiles).not.toEqual(newGame("pyramid", 43).tiles);
  });
});

describe("play", () => {
  it("blocked and non-matching clicks cost nothing", () => {
    const s = newGame("pyramid", 1);
    // Position 12 is in the middle of the bottom level, under other tiles.
    expect(select(s, 12)).toEqual({ state: s, result: "blocked" });
    const [a, b] = availableMatches(LAYOUTS[0], s.tiles)[0];
    const s1 = select(s, a).state;
    expect(select(s1, a).result).toBe("deselected");
    const s2 = select(s1, b).state;
    expect(tilesLeft(s2)).toBe(tilesLeft(s) - 2);
    expect(undo(s2).tiles).toEqual(s.tiles);
    expect(undo(s).tiles).toEqual(s.tiles);
  });

  it("random play that gets stuck is rescued by shuffle, and shuffle can be undone", () => {
    let rescued = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const l = LAYOUTS[seed % LAYOUTS.length];
      let s = newGame(l.id, seed);
      // Always take the first available match: a careless player.
      for (let m = availableMatches(l, s.tiles); m.length; m = availableMatches(l, s.tiles)) {
        s = select(select(s, m[0][0]).state, m[0][1]).state;
      }
      if (isWon(s)) continue;
      expect(isStuck(s)).toBe(true);
      const after = shuffle(s);
      if (after === s) continue; // remaining shape can't be cleared; undo is the way out
      rescued++;
      expect(tilesLeft(after)).toBe(tilesLeft(s));
      expect([...after.tiles].filter(Boolean).sort()).toEqual([...s.tiles].filter(Boolean).sort());
      expect(solve(l, after.tiles, 200000)).not.toBeNull();
      expect(undo(after).tiles).toEqual(s.tiles);
    }
    expect(rescued).toBeGreaterThan(0);
  });

  it("hint follows a winning line from a fresh deal", () => {
    for (const l of LAYOUTS) {
      let s = newGame(l.id, 7);
      let guard = 0;
      while (!isWon(s) && guard++ < 100) {
        const h = hint(l, s.tiles);
        expect(h).not.toBeNull();
        s = select(select(s, h![0]).state, h![1]).state;
      }
      expect(isWon(s)).toBe(true);
    }
  });
});
