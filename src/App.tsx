import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { canUndo, isStuck, isWon, newGame, select, shuffle, tilesLeft, undo, type GameState } from "./engine/game";
import { deal } from "./engine/generator";
import { LAYOUTS, layoutById } from "./engine/layout";
import { availableMatches, hint } from "./engine/solver";
import { LIMITS, loadSave, storeSave } from "./storage";
import { Icon, LayoutPreview } from "./ui";
import { Confetti } from "./Confetti";
import { setSoundEnabled, sfx } from "./sound";
import { winStats } from "./stats";

const IDLE_MS = 2 * 60 * 1000;
const HEADER_H = 52;
const TOOLBAR_H = 128;
/** The state simulator shows in development, or with ?debug in the address. */
const DEBUG = import.meta.env.DEV || new URLSearchParams(location.search).has("debug");

const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) & 0x7fffffff;

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  return `${mm}:${String(s % 60).padStart(2, "0")}`;
}

function nextLayoutId(current: string | null, forced: string | null): string {
  if (forced) return forced;
  const i = LAYOUTS.findIndex((l) => l.id === current);
  return LAYOUTS[(i + 1) % LAYOUTS.length].id;
}

function useWindowSize() {
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => {
    const on = () => setSize({ w: innerWidth, h: innerHeight });
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  return size;
}

export function App() {
  const initial = useMemo(loadSave, []);
  const settings = initial.settings;
  const [game, setGame] = useState<GameState>(
    () => initial.game ?? newGame(nextLayoutId(null, settings.layout), newSeed()),
  );
  const [elapsedMs, setElapsedMs] = useState(initial.elapsedMs);
  const [hintPair, setHintPair] = useState<number[]>([]);
  const [shake, setShake] = useState<number | null>(null);
  const [leaving, setLeaving] = useState<{ i: number; kind: string }[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [sound, setSound] = useState(settings.sound);
  const [wins, setWins] = useState(initial.wins);
  /** Minutes for the next game (0 = no limit), and the limit of this one. */
  const [limitMin, setLimitMin] = useState(settings.limitMin);
  const [limitMs, setLimitMs] = useState<number | null>(
    () => (initial.game ? initial.limitMs : settings.limitMin * 60000 || null),
  );
  /** True while the debug bar is showing a win that wasn't played. */
  const [simulatedWin, setSimulatedWin] = useState(false);
  setSoundEnabled(sound);
  const lastActivity = useRef(Date.now());
  const win = useWindowSize();

  const layout = layoutById(game.layoutId);
  const won = isWon(game);
  const limit = settings.timer ? limitMs : null;
  const timeUp = !won && limit !== null && elapsedMs >= limit;
  /** The last minute: the clock turns yellow and a bell rings once. */
  const low = !won && !timeUp && limit !== null && limit - elapsedMs <= 60000;
  /** The last fifteen seconds: the clock turns red and a sharper bell rings. */
  const critical = low && limit - elapsedMs <= 15000;
  const stuck = !won && !timeUp && isStuck(game);
  const total = game.tiles.length;
  const percent = Math.floor(((total - tilesLeft(game)) / total) * 100);

  // Save after every change, so reopening continues the same game.
  useEffect(
    () => storeSave({ v: 1, game, elapsedMs, limitMs, settings: { ...settings, sound, limitMin }, wins }),
    [game, elapsedMs, limitMs, limitMin, sound, wins],
  );

  // The timer only runs while she is actually playing.
  useEffect(() => {
    if (won || timeUp) return;
    const id = setInterval(() => {
      const active = document.visibilityState === "visible" && Date.now() - lastActivity.current < IDLE_MS;
      if (active) setElapsedMs((ms) => ms + 1000);
    }, 1000);
    return () => clearInterval(id);
  }, [won, timeUp]);

  useEffect(() => {
    if (timeUp) sfx.blocked();
  }, [timeUp]);
  useEffect(() => {
    if (critical) sfx.urgent();
    else if (low) sfx.warning();
  }, [low, critical]);

  useEffect(() => {
    const touch = () => (lastActivity.current = Date.now());
    addEventListener("pointerdown", touch);
    return () => removeEventListener("pointerdown", touch);
  }, []);

  const clickTile = (i: number) => {
    if (timeUp) return;
    const { state, result } = select(game, i);
    setHintPair([]);
    if (result === "blocked") {
      sfx.blocked();
      setShake(i);
      setTimeout(() => setShake((s) => (s === i ? null : s)), 350);
      return;
    }
    if (result === "matched") {
      const gone = [game.selected!, i].map((j) => ({ i: j, kind: game.tiles[j]! }));
      setLeaving(gone);
      setTimeout(() => setLeaving((l) => (l === gone ? [] : l)), 220);
      sfx.match();
      if (isWon(state)) {
        setTimeout(sfx.win, 350);
        setWins((w) => [...w, Date.now()]);
      }
    } else if (result !== "empty") {
      sfx.tap();
    }
    setGame(state);
  };

  const doUndo = () => {
    setHintPair([]);
    if (canUndo(game)) sfx.tap();
    setGame(undo(game));
  };
  const doHint = () => {
    if (won || stuck || timeUp) return;
    sfx.tap();
    setHintPair(hint(layout, game.tiles) ?? []);
  };
  const doShuffle = () => {
    setHintPair([]);
    const next = shuffle(game);
    if (next !== game) sfx.shuffle();
    setGame(next);
  };
  const startNew = (layoutId: string) => {
    setChoosing(false);
    setSimulatedWin(false);
    setHintPair([]);
    setElapsedMs(0);
    setLimitMs(limitMin * 60000 || null);
    sfx.shuffle();
    setGame(newGame(layoutId, newSeed()));
  };

  // Jump the clock to just before a warning, to hear and see it (debug only).
  const timeLeft = (ms: number) => {
    setChoosing(false);
    lastActivity.current = Date.now();
    setLimitMs(600000);
    setElapsedMs(600000 - ms);
  };

  // Jump straight to a state of the game, to see how it looks (debug only).
  const simulate = (what: "won" | "nearWin" | "stuckShuffle" | "stuckUndo") => {
    setChoosing(false);
    setHintPair([]);
    setSimulatedWin(what === "won");
    if (what === "won") sfx.win();
    const play = (s: GameState, a: number, b: number) => select(select(s, a).state, b).state;
    let s = newGame(game.layoutId, newSeed());
    if (what === "won" || what === "nearWin") {
      const stopAt = what === "won" ? 0 : 4;
      // Replay the deal's own winning line, which always works.
      const seed = newSeed();
      s = newGame(game.layoutId, seed);
      for (const [x, y] of deal(layout, seed).solution) {
        if (tilesLeft(s) <= stopAt) break;
        s = play(s, x, y);
      }
    } else if (what === "stuckShuffle") {
      // Play carelessly on fresh deals until one gets stuck with a shuffle available.
      for (let tries = 0; tries < 300; tries++) {
        s = newGame(game.layoutId, newSeed());
        for (let m = availableMatches(layout, s.tiles); m.length; m = availableMatches(layout, s.tiles)) s = play(s, m[0][0], m[0][1]);
        if (isStuck(s) && shuffle(s) !== s) break;
      }
    } else {
      // Two matching tiles left, one on top of the other: shuffle can't help.
      const under = layout.above.findIndex((ids) => ids.length > 0);
      const over = layout.above[under][0];
      const keep = s.tiles[under]!;
      const history = [...s.history, { t: "shuffle" as const, before: s.tiles }];
      s = { ...s, history, tiles: s.tiles.map((_, i) => (i === under || i === over ? keep : null)) };
    }
    setGame(s);
  };

  // Keyboard shortcuts (for Igor): Ctrl+Z undo, H hint.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") doUndo();
      else if (e.code === "KeyH" && !e.ctrlKey && !e.metaKey) doHint();
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  });

  // Fit the board to the window. u = half a tile's width, v = half its height.
  const maxZ = Math.max(...layout.positions.map((p) => p.z));
  const availW = win.w - 48;
  const availH = win.h - HEADER_H - TOOLBAR_H - 24;
  // What the tiles really cover, in units of u: upper levels are shifted up-left by LIFT each.
  const LIFT = 0.28;
  const offs = layout.positions.map((p) => (maxZ - p.z) * LIFT);
  const minX = Math.min(...layout.positions.map((p, i) => p.x + offs[i]));
  const minY = Math.min(...layout.positions.map((p, i) => (p.y * 4) / 3 + offs[i]));
  const spanX = Math.max(...layout.positions.map((p, i) => p.x + 2 + offs[i])) - minX;
  const spanY = Math.max(...layout.positions.map((p, i) => ((p.y + 2) * 4) / 3 + offs[i])) - minY;
  // The side edge (depth) is drawn outside the tile, so it comes off the room first.
  const rough = Math.min(availW / (spanX + 0.17), availH / (spanY + 0.17));
  const depth = Math.max(4, Math.round(rough * 0.17));
  const u = Math.max(12, Math.min((availW - depth) / spanX, (availH - depth) / spanY));
  const v = (u * 4) / 3;
  const lift = u * LIFT;
  const boardW = spanX * u + depth;
  const boardH = spanY * u + depth;

  const tile = (i: number, kind: string, extra: string, onClick?: () => void) => {
    const p = layout.positions[i];
    return (
      <button
        key={`${i}-${extra.includes("leaving") ? "x" : "t"}`}
        class={`tile ${extra}`}
        style={{
          left: `${(p.x - minX) * u + (maxZ - p.z) * lift}px`,
          top: `${p.y * v + (maxZ - p.z) * lift - minY * u}px`,
          width: `${2 * u}px`,
          height: `${2 * v}px`,
          zIndex: p.z * 1000 + p.y * 30 + p.x,
          "--depth": `${depth}px`,
        }}
        onClick={onClick}
        tabIndex={onClick ? 0 : -1}
        aria-label={kind}
      >
        <img src={`./tiles/${kind}.svg`} alt="" draggable={false} />
      </button>
    );
  };

  const limitAt = LIMITS.indexOf(limitMin);
  const canShuffle = stuck && shuffle(game) !== game;
  const stats = winStats(simulatedWin ? [...wins, Date.now()] : wins);

  return (
    <div class="screen">
      {DEBUG && (
        <div class="debug">
          <b>Show state</b>
          <button onClick={() => simulate("nearWin")}>2 pairs left</button>
          <button onClick={() => simulate("won")}>Won</button>
          <button onClick={() => simulate("stuckShuffle")}>Stuck</button>
          <button onClick={() => simulate("stuckUndo")}>Stuck, undo only</button>
          <button onClick={() => timeLeft(65000)}>1:05 left</button>
          <button onClick={() => timeLeft(20000)}>20 s left</button>
          <button onClick={() => setChoosing(true)}>Layout chooser</button>
        </div>
      )}
      <header style={{ height: `${HEADER_H}px` }}>
        <span class={`timer ${limit !== null ? "countdown" : ""} ${critical || timeUp ? "critical" : low ? "low" : ""}`}>
          {settings.timer ? clock(limit !== null ? Math.max(0, limit - elapsedMs) : elapsedMs) : ""}
        </span>
        <span class="left">Готово: {percent}%</span>
        <span class="timer right">
          <button class="sound" onClick={() => setSound(!sound)} aria-label={sound ? "Выключить звук" : "Включить звук"} aria-pressed={sound}>
            <Icon name={sound ? "soundOn" : "soundOff"} />
          </button>
        </span>
      </header>

      <main>
        <div class="board" style={{ width: `${boardW}px`, height: `${boardH}px` }}>
          {game.tiles.map((kind, i) => {
            if (kind === null) return null;
            const cls = [
              game.selected === i ? "selected" : "",
              hintPair.includes(i) ? "hint" : "",
              shake === i ? "shake" : "",
            ].join(" ");
            return tile(i, kind, cls, () => clickTile(i));
          })}
          {leaving.map((t) => tile(t.i, t.kind, "leaving"))}
        </div>
      </main>

      <footer style={{ height: `${TOOLBAR_H}px` }}>
        <button onClick={doUndo} disabled={!canUndo(game)}><Icon name="undo" />Отменить</button>
        <button onClick={doHint} disabled={won || stuck || timeUp}><Icon name="hint" />Подсказка</button>
        <button onClick={doShuffle} disabled={won || tilesLeft(game) < 4}><Icon name="shuffle" />Перемешать</button>
        <button onClick={() => setChoosing(true)}><Icon name="plus" />Новая игра</button>
      </footer>

      {won && !choosing && <Confetti key={game.seed} />}
      {won && !choosing && (
        <div class="overlay">
          <div class="panel" role="dialog" aria-label="Победа">
            <h1>Молодец!</h1>
            {settings.timer && <p>Время: {clock(elapsedMs)}</p>}
            {stats.firstToday && <p class="badge"><Icon name="star" />Первая победа сегодня!</p>}
            <div class="stats">
              <div>Побед на этой неделе<b>{stats.week}</b></div>
              <div>Побед всего<b>{stats.total}</b></div>
            </div>
            <div class="row"><button class="primary" onClick={() => setChoosing(true)}>Новая игра</button></div>
          </div>
        </div>
      )}
      {timeUp && !choosing && (
        <div class="overlay">
          <div class="panel" role="dialog" aria-label="Время вышло">
            <h1>Время вышло</h1>
            <p>Готово: {percent}%</p>
            <div class="row">
              <button class="primary" onClick={() => setChoosing(true)}>Новая игра</button>
              <button onClick={() => setLimitMs(null)}>Доиграть без времени</button>
            </div>
          </div>
        </div>
      )}
      {stuck && !choosing && (
        <div class="overlay">
          <div class="panel" role="dialog" aria-label="Ходов больше нет">
            <h1>Ходов больше нет</h1>
            <div class="row">
              {canShuffle && <button class="primary" onClick={doShuffle}>Перемешать</button>}
              <button class={canShuffle ? "" : "primary"} onClick={doUndo}>Отменить ход</button>
            </div>
          </div>
        </div>
      )}
      {choosing && (
        <div class="overlay">
          <div class="panel" role="dialog" aria-label="Новая игра">
            <h1>Новая игра</h1>
            <p>Выберите раскладку</p>
            <div class="row">
              {LAYOUTS.map((l) => (
                <button class="choice" onClick={() => startNew(l.id)}>
                  <LayoutPreview layout={l} />
                  {l.name}
                </button>
              ))}
            </div>
            <p class="limit-label">Время на игру</p>
            <div class="stepper">
              <button onClick={() => setLimitMin(LIMITS[limitAt - 1])} disabled={limitAt <= 0} aria-label="Меньше времени">−</button>
              <b>{limitMin ? `${limitMin} мин` : "Без ограничения"}</b>
              <button onClick={() => setLimitMin(LIMITS[limitAt + 1])} disabled={limitAt >= LIMITS.length - 1} aria-label="Больше времени">+</button>
            </div>
            {!won && !timeUp && (
              <div class="row"><button onClick={() => setChoosing(false)}>Продолжить эту игру</button></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
