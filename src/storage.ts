import type { GameState } from "./engine/game";
import { LAYOUTS } from "./engine/layout";

const KEY = "mahjong.save.v1";

export interface Settings {
  timer: boolean;
  /** Minutes allowed for a new game; 0 means no limit. */
  limitMin: number;
  sound: boolean;
  /** Force one layout (for Igor); null rotates through all of them. */
  layout: string | null;
}

export interface Save {
  v: 1;
  game: GameState | null;
  elapsedMs: number;
  /** The time limit of the game in progress; null when it has none. */
  limitMs: number | null;
  settings: Settings;
  /** The time of every win, oldest first (for the win screen's counts). */
  wins: number[];
}

/** The time limits offered, in minutes; 0 means no limit. */
export const LIMITS = [0, 5, 10, 15, 20, 30, 45, 60];

const DEFAULTS: Settings = { timer: true, limitMin: 10, sound: true, layout: null };

function read(): Save {
  const fresh: Save = { v: 1, game: null, elapsedMs: 0, limitMs: null, settings: { ...DEFAULTS }, wins: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || raw.v !== 1) return fresh;
    const settings: Settings = { ...DEFAULTS, ...raw.settings };
    if (!LIMITS.includes(settings.limitMin)) settings.limitMin = DEFAULTS.limitMin;
    const g = raw.game as GameState | null;
    const layout = g && LAYOUTS.find((l) => l.id === g.layoutId);
    const ok = g && g.v === 1 && layout && Array.isArray(g.tiles) && g.tiles.length === layout.positions.length;
    // A save this version can't read starts a fresh game instead of crashing.
    const wins = Array.isArray(raw.wins) ? raw.wins.filter((t: unknown) => typeof t === "number") : [];
    // A game saved before time limits existed carries on without one.
    const limitMs = ok && typeof raw.limitMs === "number" ? raw.limitMs : null;
    return { v: 1, game: ok ? g : null, elapsedMs: ok ? Number(raw.elapsedMs) || 0 : 0, limitMs, settings, wins };
  } catch {
    return fresh;
  }
}

/** Load the save, then apply Igor's hidden URL parameters (kept from then on). */
export function loadSave(): Save {
  const save = read();
  const q = new URLSearchParams(location.search);
  const timer = q.get("timer");
  if (timer === "off") save.settings.timer = false;
  if (timer === "on") save.settings.timer = true;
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
