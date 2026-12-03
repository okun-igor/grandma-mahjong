import type { GameState } from "./engine/game";
import { LAYOUTS } from "./engine/layout";

const KEY = "mahjong.save.v1";

export interface Settings {
  /** Lightly shade tiles that can't be taken yet. */
  shade: boolean;
  timer: boolean;
  sound: boolean;
  /** Force one layout (for Igor); null rotates through all of them. */
  layout: string | null;
}

export interface Save {
  v: 1;
  game: GameState | null;
  elapsedMs: number;
  settings: Settings;
  /** The time of every win, oldest first (for the win screen's counts). */
  wins: number[];
}

const DEFAULTS: Settings = { shade: true, timer: true, sound: true, layout: null };

function read(): Save {
  const fresh: Save = { v: 1, game: null, elapsedMs: 0, settings: { ...DEFAULTS }, wins: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || raw.v !== 1) return fresh;
    const settings = { ...DEFAULTS, ...raw.settings };
    const g = raw.game as GameState | null;
    const layout = g && LAYOUTS.find((l) => l.id === g.layoutId);
    const ok = g && g.v === 1 && layout && Array.isArray(g.tiles) && g.tiles.length === layout.positions.length;
    // A save this version can't read starts a fresh game instead of crashing.
    const wins = Array.isArray(raw.wins) ? raw.wins.filter((t: unknown) => typeof t === "number") : [];
    return { v: 1, game: ok ? g : null, elapsedMs: ok ? Number(raw.elapsedMs) || 0 : 0, settings, wins };
  } catch {
    return fresh;
  }
}

/** Load the save, then apply Igor's hidden URL parameters (kept from then on). */
export function loadSave(): Save {
  const save = read();
  const q = new URLSearchParams(location.search);
  const onOff = (name: "shade" | "timer") => {
    const v = q.get(name);
    if (v === "off") save.settings[name] = false;
    if (v === "on") save.settings[name] = true;
  };
  onOff("shade");
  onOff("timer");
  const layout = q.get("layout");
  if (layout === "any") save.settings.layout = null;
  else if (layout && LAYOUTS.some((l) => l.id === layout)) save.settings.layout = layout;
  return save;
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: the game still plays, it just won't resume.
  }
}
