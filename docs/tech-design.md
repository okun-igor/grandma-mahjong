# Grandma Mahjong: tech design

Status: approved by Igor, 2026-12-03 (rev. 2: timer, sound, name, achievements)
Name: «Маджонг»

## 1. Who it's for

| | |
|---|---|
| Player | Igor's grandma, already plays tile-matching mahjong solitaire |
| Device | Windows laptop, Edge or Chrome. Typical screens are 1366×768 or 1920×1080 at 125–150% scaling, so the design target is a 1280×720 window (CSS px) |
| Language | Russian |
| Eyesight | Weak: needs very large tiles and text, strong contrast |
| Tech comfort | Gets lost in menus: one screen, nothing to configure |
| Wish | Opens from a desktop icon in its own window, not as a browser tab |

Design rules that follow from this:
- One screen. No menus, settings page, accounts, sign-in, ads, scores or network calls. The timer is there but quiet: it never pressures or ends a game.
- Every action is one plain left click. No drag, no double-click, no right-click.
- Nothing she does can lose the game: unlimited undo, a hint button, a shuffle when stuck, automatic save and resume.
- Fewer, bigger tiles beat a full 144-tile board she can't see.

## 2. Approaches

| | A. Installable web app (PWA) | B. Native Windows app (Tauri) | C. HTML file on her desktop |
|---|---|---|---|
| Opens as | Own window, desktop/taskbar icon | Own window, Start menu icon | A browser tab |
| Install | Igor opens a link in Edge once, clicks Install | Download .exe, past a SmartScreen warning (unsigned) | Copy a file |
| Offline | Yes (service worker) | Yes | Yes |
| Updates | Automatic on next launch | Needs a signed updater, or reinstall | Igor re-copies the file |
| Build cost | Lowest | Medium (Rust toolchain, signing) | Lowest |
| Meets "not a tab" | Yes | Yes | No |

**Recommendation: A.** It gives her exactly what she asked for (an icon that opens its own window) with no installer, no warnings, and Igor can ship fixes without touching her PC. B only wins if Edge's install ever stops working for her; the game code would move over unchanged, since Tauri wraps the same web app.

## 3. Scope

In (v1):
- Classic mahjong solitaire rules, classic tile symbols drawn in an original style.
- 3–4 original layouts of 72–108 tiles, at most 4 levels high, sized so tiles stay large.
- Every deal is solvable.
- Select, match, undo (unlimited), hint, shuffle when stuck, new game, win screen.
- Blocked tiles look the same as free ones: she found the shaded version too easy (December 2026).
- A quiet game timer (see §7).
- Soft, soothing sound effects, no music (see §9a).
- Auto-save after every move; reopening continues the same game.
- Russian interface text; the game is called «Маджонг».
- Installable, offline, auto-updating.

Out (v1):
- 4-player mahjong, opponents, online play.
- Score, leaderboards, countdowns or time limits.
- Achievements and best times: planned for version 2 (§12).
- Music.
- Settings screen, themes, tile sets. Igor can change a few things through hidden URL parameters (see §8).
- Phone and tablet layouts (the page will work, but isn't tuned for them).
- Any account, analytics, tracking or ads.
- Any layout, artwork, name or look copied from an existing mahjong app.

## 4. Game logic and rules engine

A pure TypeScript module with no UI code, so it can be tested on its own.

**Tiles.** 36 kinds: three suits of 1–9 (dots, bamboo, characters), four winds, three dragons, plus a flowers group and a seasons group. Same kinds match each other; any flower matches any flower, any season any season. A 72-tile layout uses a subset of kinds (each kind appears 2 or 4 times, always an even count).

**Board.** A list of positions `{x, y, z}` on a half-tile grid (so tiles can sit offset by half a tile, as in classic layouts). Each position holds one tile or is empty.

**Free tile.** A tile is free when no tile overlaps it from the level above, and at least one of its sides (left or right) has no neighbour on the same level. Overlap and neighbour tests are pre-computed per layout into lookup tables, so checking freeness is cheap.

**State and moves.**
```
GameState { layoutId, seed, tiles: Map<positionId, kind>, history: Move[] }
Move = { kind: "match", a, b } | { kind: "shuffle", before, after }
```
- `select(pos)`: if the tile is blocked, return "blocked" (UI gives a gentle shake, nothing else). If it matches the selected tile, remove both and push a match. If not, the new tile becomes the selection.
- `undo()`: pop the last move and restore it. Shuffles are undoable too.
- `availableMatches()`: all pairs of free, matching tiles.
- `isWon()`: board empty. `isStuck()`: tiles remain and `availableMatches()` is empty.

## 5. Board generation (solvable deals)

Freeness depends only on which positions are filled, not on which tile sits there. So the generator first plans a removal order on the empty shape, then paints tiles onto it:

1. Start with every position of the layout filled with a blank.
2. Repeatedly pick two random free blanks, remove them, and record them as a pair.
3. If fewer than two blanks are free before the board is empty, restart with the next random number (rare; capped retries, then fall back to the next seed).
4. Shuffle the tile kinds, deal them out as pairs, and give each recorded pair one kind.

The recorded order is a winning line, so every deal can be won. The generator is seeded (`seed` saved with the game), so a deal can be replayed exactly when debugging.

**Shuffle when stuck.** Run the same algorithm on the positions still on the board and re-deal the remaining kinds as pairs. The result is solvable again. The UI offers this automatically when she's stuck (see §7).

**Hint.** Runs a small depth-first solver on the current board with a time budget (~50 ms) and highlights the first pair of a winning line. If the budget runs out, it highlights any available match. Since undo is unlimited and shuffle always rescues, a not-perfect hint never traps her.

## 6. Rendering

- **Preact + DOM**, each tile an absolutely positioned element holding an inline SVG face. About 100 elements is trivial for any PC, text and symbols stay sharp at any Windows scaling, and click targets are real elements.
- **Fit to window.** Board scale is computed from the window size and the layout's bounds, so the board fills the window under the toolbar. Target: tiles at least 70 px wide in a 1280×720 window. Layouts are chosen to make that possible.
- **Stacking.** Higher levels drawn with a small offset up-left and a soft shadow so height reads clearly.
- **Tile faces.** Original SVG artwork, drawn for weak eyesight: thick strokes, few details, one strong colour per suit (and different shapes, so colour isn't the only cue), and a large Arabic numeral in the corner of suit tiles. No dependence on Chinese fonts: every symbol is a path.
- **States.** Free: full colour. Blocked: looks the same as free (the shade was removed in December 2026, she found it too easy). Selected: lifted, thick dark-blue outline. Hint: both tiles pulse slowly. Removed pair: fades out in 200 ms (no motion if Windows has "reduce animations" on).
- **Why shade, and why only lightly.** Shading blocked tiles does make the game easier, but it removes the part that is hardest for weak eyes (judging which stacked tile is free) and keeps the part that is the real game: choosing which of several matches to take so you don't get stuck later. A light shade is a cue, not an answer. If it feels too easy for her, `?shade=off` turns it off (see §8); Phase 5 checks this with her.

## 7. Screen and controls

One screen: the board, and a toolbar along the bottom with four large buttons (icon plus word, 28 px text, at least 72 px tall):

| Button | Does |
|---|---|
| Отменить | Undo last move |
| Подсказка | Show a matching pair |
| Перемешать | Shuffle remaining tiles (solvable) |
| Новая игра | Start a new deal, after a one-click "Начать новую игру?" confirmation with two big buttons |

Above the board, one line in large text: "Готово: 45%", and on the left a countdown of the time limit (10 minutes by default, changed in the new game dialog, "Без ограничения" turns it off). In the top-right corner, a small speaker button that turns sound on or off (the only toggle in the game).

**Timer.** Counts up, top-left, in a smaller, low-contrast grey ("12:34"), with no clock icon, ticking animation or colour change. It pauses when the window is minimised or in the background, and after 2 minutes without a click (resumes on the next click), so a tea break doesn't count. Undo and shuffle don't add time. It's saved with the game and shown once, clearly, on the win screen.

- When stuck: a large, calm panel "Ходов больше нет" with two buttons, "Перемешать" and "Отменить ход". No "game over".
- When won: "Молодец!", the time ("Время: 12:34"), and one button, "Новая игра".
- New games rotate through the layouts, so she sees variety without choosing.
- Keyboard shortcuts for Igor only: Ctrl+Z undo, H hint.

## 8. Saving progress

- After every move, the game state (layout, seed, tiles, history, elapsed time) and the sound on/off choice are written to `localStorage` under one versioned key. It's a few KB.
- On launch, a saved unfinished game opens straight away; otherwise a new one starts. There is no "continue?" question.
- Save format carries a version number; a future version migrates old saves or, if it can't, starts a fresh game rather than crashing.
- Hidden URL parameters for Igor (read once, stored with the save): `?layout=<id>` to force a layout, `?size=large|xl` to scale tiles up further, `?timer=off` to hide the timer.
- Risk: if someone clears Edge's site data, the current game is lost. Acceptable; nothing else is stored.

## 9. Accessibility

- Text contrast at least 7:1 (WCAG AAA); tiles on a plain, calm background with no texture.
- Minimum text 24 px; buttons at least 72 px tall, spaced so a near-miss doesn't hit the neighbour.
- Respects Windows display scaling and "reduce animations".
- No time limits, no flashing, no sound surprises.
- Wrong clicks cost nothing: a blocked tile shakes gently, a non-match just changes the selection.
- Buttons have Russian labels for screen readers, though she isn't expected to use one.

## 9a. Sound

Soft, short, low-volume effects; no music, nothing sharp or high-pitched.

| Event | Sound |
|---|---|
| Select a tile | Very soft wooden tap |
| Match | Two tiles touching: a warm, slightly longer clack with a gentle fade |
| Blocked tile clicked | A muted low tap (not a buzzer or "wrong" sound) |
| Shuffle | Quiet shuffle of tiles, under a second |
| Win | A short, calm three-note chime |

- Made with the Web Audio API: either synthesized in code (a filtered noise burst plus a soft tone, with a slow fade) or a few small original recordings (under 30 KB each). Synthesis means no audio files and no licensing; Phase 3 picks whichever sounds warmer.
- Master volume about 40%, so her laptop's volume stays the real control.
- On by default; the speaker button turns it off. Sounds only play after a click, so the browser never blocks them.
- Sound follows only its own button, not the Windows "reduce animations" setting.

## 10. Tech stack

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript | Engine is easy to test and refactor |
| UI | Preact | React-style components at ~4 KB |
| Build | Vite | Fast, simple static output |
| PWA | vite-plugin-pwa (Workbox) | Manifest, offline cache, auto-update |
| Tests | Vitest (engine), Playwright (smoke on 1366×768 and 1920×1080) | |
| Hosting | GitHub Pages or Cloudflare Pages, HTTPS, free | Static files, no server |
| Fonts | System font (Segoe UI on Windows, has Cyrillic) | Nothing to download |
| Sound | Web Audio API | Built into the browser, no library |

No backend, no database, no third-party scripts.

## 11. Delivery to grandma

1. Igor deploys the site to a fixed address (it must never change: the install and her saved game are tied to it).
2. On her PC (in person or by remote session), Igor opens the address in Edge and clicks **Install** (Edge shows it in the address bar, or under ⋯ → Apps).
3. Edge creates a desktop and Start icon; Igor pins it to the taskbar. It opens in its own window with no address bar or tabs.
4. Manifest: `display: "standalone"`, Russian name, large original icon, `lang: "ru"`.
5. Updates: the new version downloads in the background and applies on the next launch, never mid-game. Her save carries over.

## 12. Build plan

| Phase | Delivers | Done when |
|---|---|---|
| 0. Setup | Repo, Vite + Preact + TS, Vitest, deploy pipeline | Empty page live at the final address |
| 1. Engine | Layout format, freeness, moves, undo, generator, shuffle, solver/hint | Tests pass; 10,000 generated deals each replay to a win |
| 2. Playable | One layout on screen, click to match, toolbar, timer, stuck and win panels, auto-save | Igor plays a full game in the browser, close and reopen resumes it |
| 3. Look and sound | Original SVG tile faces, colours, shading, 3–4 original layouts, Russian copy, sound effects | Igor approves tile art, contrast and sounds in a 1280×720 window |
| 4. Install | Manifest, icon, offline, auto-update, Playwright smoke | Installs in Edge on Windows, opens in own window offline |
| 5. Grandma | Install on her PC, watch her play one game | She plays without help; fixes from what Igor saw |

Phase 3 is design work Igor may want to lead (tile faces, icon, name); phases 1–2 can use placeholder tiles meanwhile.

### Version 2 (after she's playing v1)

- **Achievements.** A handful of gentle ones, shown as a short, quiet card on the win screen (never interrupting play): first win, 10 / 50 / 100 games won, a win with no hints, a win with no undo, every layout won, a new best time. Stored in `localStorage` next to the save. Reached from the win screen only, so no new menu.
- **Best time per layout**, shown on the win screen ("Лучшее время: 10:02").
- More layouts, if she wants variety.

## 13. Open questions

1. Is the light shade of blocked tiles right for her, or too easy? Decided in Phase 5 by watching her play.
2. Which achievements she'd actually enjoy (decide before version 2).

## 14. Changes since approval (2026-12-03)

- **Tile art:** not original artwork. The faces are the Regular set from FluffyStuff/riichi-mahjong-tiles (public domain, CC0), see `public/tiles/SOURCE.md`. That set has no flowers or seasons, so the game uses 34 kinds. The white dragon's blue frame is drawn in CSS. No corner numerals.
- **Layout choice:** "Новая игра" opens a chooser with a picture of each layout (Пирамида, Мост, Два холма) instead of a yes/no confirmation; layouts no longer rotate by themselves.
- **Buttons:** one line-icon style, icon above the word.
- **Win screen:** confetti, and under the time: a "Первая победа сегодня!" badge, wins this week (from Monday), and total wins. The time of each win is kept in the save. Other achievements stay in version 2.
- **Sound:** synthesized with Web Audio (no audio files): tap, match, blocked, shuffle, win. Speaker button top-right.
- **State simulator:** a debug bar (dev server, or `?debug` in the address) jumps to: 2 pairs left, won, stuck, stuck with undo only, layout chooser. Simulated wins are not counted.
- **Hint solver:** finds a winning line on 97–99% of fresh deals; otherwise shows any match.
- **Not built:** the `?size=` parameter.
