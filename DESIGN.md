# BLOCK DROP — design & contract

An original, old-fashioned falling-block puzzle for phone browsers, published as a
static GitHub Pages site. Japanese UI, minimal classic look, no effects.

This file is the shared contract between the UI owner (this doc, `index.html`,
`styles.css`) and Astra (`app.js`, `engine.js`, tests, README, Pages). Section
owners are marked; change requests go through files (see §9).

Key words: **MUST** = required for release, **SHOULD** = expected unless there is a
documented reason, **MAY** = optional.

---

## 1. Requirements

### 1.1 Product (MUST)

- R1 Classic single-player falling-block game: 10 × 20 well, seven 4-cell pieces,
  full rows clear, speed rises with cleared lines, game ends when a new piece
  cannot appear.
- R2 Plays well on a phone browser in portrait with on-screen touch buttons; also
  playable on desktop with a keyboard.
- R3 Japanese UI text. Title is the original name **BLOCK DROP**
  (no official names, logos, artwork, colour schemes, music or sounds of any
  existing game).
- R4 No extra effects: no animations, transitions, particles, flashes, screen
  shake, sound or vibration. Line clears are instant.
- R5 Static, build-free files served from a repository subpath on GitHub Pages
  (`https://<user>.github.io/<repo>/`). All URLs relative; no root-relative
  (`/…`) URLs.
- R6 No external resources at runtime: no CDNs, web fonts, remote images,
  analytics, trackers, ads, accounts or network calls. Enforced by a CSP (§7).
- R7 Small phones supported: everything fits without page scrolling from
  320 × 480 CSS px upward (portrait), and in short landscape down to 568 × 260.
- R8 Keyboard hints are shown in the UI (start screen always; side panel on
  desktop).

### 1.1a Follow-up 2026-11-29 (user-approved, MUST)

- R9 Piece colours: each of the seven pieces has its own flat colour, the same
  whether falling, locked or in the つぎ preview; light and dark palettes (§5.1).
  The colours MUST NOT follow any existing game's piece-colour assignment (R3).
- R10 Quiet landing ghost: the cells where the falling piece would come to rest
  (same rule as hard drop) are outlined in that piece's colour, no fill, no
  motion. Ghost cells covered by the falling piece itself are not marked.
- R11 Slower start: level 1 gravity is 1000 ms per row (was 850 ms). Level 2 and
  above are unchanged (§2).
- R12 Discoverable pause on phones: the one existing pause button stays the only
  pause control, keeps `data-action="pause"`, and is visible the whole time the
  state is `playing`. On touch layouts it sits at the top of the side panel with a
  pause icon and the 一時停止 label, at least 44 × 44 px. R7 still holds
  (320 × 480 portrait, 568 × 260 landscape).

Still in force: R4 (no animation, sound or effects) and flat styling.

### 1.2 Non-goals (do not add without a user request)

Hold piece, more than one preview, T-spin/combo/back-to-back bonuses, lock-delay
resets, swipe gestures, sound, vibration, themes, online rankings, PWA/service
worker, settings screen. (The ghost piece was a non-goal until the user requested
it on 2026-11-29; see R10.)

---

## 2. Game rules contract — owner: Astra (`engine.js`)

Mirrors `engine.js` as read on 2026-11-29 12:07, plus the agreed 2026-11-29
follow-up (R11 gravity, R10 landing rule), which Astra implements. Astra owns
these numbers; if the engine changes, Astra notes it in `.qa/notes-for-ui.md`
(§9) and this table is updated.

| Item | Rule |
|---|---|
| Well | 10 columns × 20 rows, all visible, row 0 at top |
| Pieces | I J L O S T Z, defined as masks in their own square (I 4×4, O 2×2, others 3×3) |
| Randomiser | 7-bag (shuffle all seven, deal, repeat); RNG injectable `new Game(random)` |
| Spawn | rotation 0, `x = floor((10 − maskSize) / 2)`, `y = 0`; if it does not fit → `gameover` |
| Move | one column left/right if it fits |
| Rotate | clockwise only, inside the piece's square; x is clamped back inside the walls; fails if blocked by locked cells |
| Gravity | level 1: **1000 ms** per row (follow-up R11; was 850). Level ≥ 2 unchanged: `max(90, round(850 × 0.85^(level − 1)))` ms → 723, 614, 522, 444 … 103 at level 14, 90 from level 15 |
| Landing (ghost) | display only, no rule effect: the active piece moved straight down while it fits, i.e. exactly where `hardDrop()` would lock it. Whether app.js computes it or the engine exposes a helper is Astra's choice |
| Lock | immediately when a gravity step or soft-drop step cannot move down (no lock delay) |
| Soft drop | one row, +1 point per row moved |
| Hard drop | drop to rest, +2 points per row, lock immediately |
| Line clear | full rows removed at once, rows above fall; points `[0, 40, 100, 300, 1200][n] × level` |
| Level | `1 + floor(lines / 10)` |
| States | `ready` → `playing` ⇄ `paused`; `playing` → `gameover`; `start()` from `ready` or (via restart) `paused`/`gameover` |

Engine API used by `app.js` and tests (ES module, no DOM access):
`COLUMNS`, `ROWS`, `pieceCells(type, rotation)`, `new Game(random)`,
`game.state`, `game.board[row][col]` (type letter or `null`), `game.active`
(`{type, x, y, rotation}` or `null`), `game.next`, `game.score`, `game.lines`,
`game.level`, `game.gravityMs`, `start()`, `move(±1)`, `rotate()`, `tick()`,
`softDrop()`, `hardDrop()`, `pause()`, `resume()`.

---

## 3. Page contract (DOM) — owner: UI (`index.html`, `styles.css`)

`index.html` loads exactly two same-origin files besides itself:
`styles.css` (`<link rel="stylesheet" href="styles.css">`) and
`app.js` (`<script type="module" src="app.js"></script>`). `app.js` may import
other relative modules (e.g. `./engine.js`). Because it is a module, the page
must be served over http(s); `file://` will not run the game.

### 3.1 Elements app.js writes to

| Selector | app.js does |
|---|---|
| `body[data-state]` | Set to the engine state: `ready` \| `playing` \| `paused` \| `gameover`. HTML ships `ready`. CSS shows/hides overlays and the pause button from this alone. |
| `#board` | On init, fill with exactly **200** `<div class="cell">` (row-major, index = `row * 10 + col`, top-left first). |
| `#board .cell` | Set `className` to `cell` (empty), `cell is-fill` (locked block), `cell is-cur` (falling piece) or `cell is-ghost` (landing ghost, R10). **Every** `is-fill` and `is-cur` cell also carries `data-piece` = its piece letter (`I J L O S T Z`; locked cells use the letter stored in `game.board`). Ghost: the active piece's landing cells (§2) that are not also `is-cur` get `cell is-ghost` and `data-piece` = the active piece's letter; so no ghost cells while the piece is already resting or when there is no active piece. A cell has at most one of `is-fill` / `is-cur` / `is-ghost`. Empty cells: remove `data-piece`. CSS paints colour only from `is-fill` / `is-cur` / `is-ghost` + `data-piece`, and falls back to the old single block colour if `data-piece` is missing. |
| `#next` | On init, fill with **8** `<div class="cell">` (4 columns × 2 rows). For the next piece, mark `cell is-fill` with `data-piece` = the letter at index `y * 4 + x` for each `[x, y]` of `pieceCells(next, 0)` with `y < 2`; others `cell` with no `data-piece`. Set `#next[data-k]` to the piece letter (`I J L O S T Z`); CSS centres the shape from that. Empty preview on `ready` (no `data-k`). |
| `#score` `#lines` `#level` | `textContent` = plain integer (no separators). |
| `#best` | Best score, persisted in `localStorage` key `blockdrop.best` (wrap every access in try/catch; works without storage). |
| `#final-score` | Final score, set when entering `gameover`. |
| `#new-best` | Remove the `hidden` attribute when this game set a new best, add it back on restart. |

MAY: add class `is-down` to a `.key` while its pointer is held (CSS styles it like
`:active`; useful where iOS Safari does not apply `:active` to pointer-only buttons).

Do not use `setAttribute('style', …)` or inline `style=""` (blocked by CSP);
`element.style.prop = …` via CSSOM is allowed but should not be needed.

### 3.2 Controls app.js binds (`[data-action]`)

| `data-action` | Element | Event | Effect |
|---|---|---|---|
| `start` | button in ready overlay | `click` | start game (only from `ready`) |
| `resume` | button in pause overlay | `click` | resume |
| `restart` | buttons in pause and game-over overlays | `click` | start a new game |
| `pause` | `button.pause-btn` in the side panel: the only pause button, visible whenever the state is `playing` (hidden under the overlays otherwise). Its position (top of the side panel on touch layouts, bottom on desktop) and its icon are pure HTML/CSS (R12) | `click` | pause (binding unchanged by the follow-up) |
| `left` `right` | touch pad | `pointerdown` … `pointerup`/`pointercancel`/`lostpointercapture` | move, with hold-repeat (§4) |
| `down` | touch pad | same as above | soft drop, with hold-repeat |
| `drop` | touch pad | `pointerdown` | hard drop (once per press) |
| `rotate` | touch pad | `pointerdown` | rotate (once per press) |

Touch-pad buttons and the pause button carry `tabindex="-1"` so they never hold
focus (prevents Space/Enter from re-activating a focused button). On
`pointerdown`, app.js SHOULD call `preventDefault()` and `setPointerCapture()`.
Every action MUST be guarded by state (e.g. `start` does nothing while playing)
so a duplicate event is harmless.

`tabindex="-1"` stops Tab, not mouse focus: desktop Chrome still focuses the
pause button when it is clicked, and it stays focused (now hidden) while paused.
So the Enter key MUST fall back to the §4 table unless focus is on a button
inside the visible overlay (e.g. defer to native activation only when
`event.target.closest(".overlay")`), or app.js blurs the button on pause.

### 3.3 Elements app.js must not need to touch

Layout, sizing, visibility of overlays, icons, labels and hints are pure HTML/CSS.

---

## 4. Input contract — owner: Astra (`app.js`)

Keyboard (listen on `window` `keydown`/`keyup`; `preventDefault()` on handled keys
so arrows/Space never scroll; ignore `event.repeat` and run our own repeat):

| Key (`event.key` / `code`) | ready | playing | paused | gameover |
|---|---|---|---|---|
| `ArrowLeft` / `ArrowRight` | – | move (repeat) | – | – |
| `ArrowDown` | – | soft drop (repeat) | – | – |
| `ArrowUp`, `x`/`X` | – | rotate | – | – |
| Space (`" "`) | – | hard drop | – | – |
| `p`/`P`, `Escape` | – | pause | resume | – |
| `Enter` | start | – | resume | restart |

Hold-repeat (keyboard and touch): left/right act on press, then repeat after
**170 ms** every **50 ms**; down acts on press, then repeats every **50 ms**.
Releasing (or pausing, or `blur`) cancels all repeats.

Other: on `visibilitychange` to hidden while playing → pause (SHOULD). Render only
on state change (no per-frame DOM rewrite needed).

---

## 5. Visual spec — owner: UI (informative for reviewers)

- Classic and flat: warm paper background, ink frame and text, monochrome chrome;
  dark scheme via `prefers-color-scheme: dark`. Blocks are flat fills in their
  piece colour (§5.1; locked, falling and preview alike); a 1 px well-coloured gap
  separates cells; faint grid lines in the well. No gradients, bevels, shadows
  or glow.
- Landing ghost (R10): a 2 px outline in the piece colour, inset inside the same
  1 px gap, with a transparent centre (grid lines show through). Nothing else
  changes on it: no fill, no blinking.
- System fonts only (Japanese sans stack, monospace for numbers/title).
- Portrait: well on the left, side panel on the right (title, 一時停止, つぎ,
  スコア, ライン, レベル, ハイスコア), touch pad below: `[左][下][右]  [落とす][回転]`
  (move cluster under the left thumb, rotate at the far right).
- Pause button (R12): the side panel's full width, ≥ 44 px tall, two-bar pause
  icon + 一時停止. On touch layouts it is directly under the title (portrait) or
  first in the panel (short landscape, where the title is hidden), i.e. at the
  top right of the well where phone players look for it, and away from the pad
  so it is not hit while playing. Desktop keeps it at the bottom of the panel.
  Hidden (`visibility`) in every state but `playing`, where the overlays cover the
  panel anyway.
- Short landscape (`max-height: 520px`): `[左][下][右] | well | side | [落とす][回転]`.
- Desktop (`hover: hover` and `pointer: fine`, no coarse pointer): touch pad
  hidden, key list shown in the side panel.
- Cell size is an integer px computed in CSS from the viewport (`dvh`/`vw`,
  safe-area insets), capped at 36 px. The well always keeps 1:2.
- Overlays (ready / paused / game over) cover the well + side panel area with a
  90 % scrim (portrait/desktop: the pad stays visible, greyed and inert; short
  landscape: the overlay spans the whole row and the card goes two-column).
- Enter-key one-liners in overlays are hidden on touch-only devices; the start
  screen's keyboard table is always shown (R8).
- Touch: `touch-action: none` on well and pad, `manipulation` elsewhere; no text
  selection or long-press callout; no pull-to-refresh (`overscroll-behavior`).
- No `transition`, `animation` or `@keyframes` anywhere. Press feedback is an
  instant `:active` colour change only.

### 5.1 Piece palette (R9)

Muted, earthy, original tones chosen for this game. The assignment deliberately
differs from any existing game's piece colours (R3). Tokens `--p-i` … `--p-z` in
`styles.css`; contrast is against the well background.

| Piece | Light (well `#f6f5f0`) | Dark (well `#0d0d0c`) |
|---|---|---|
| I | brick `#bd4a3c` (4.6:1) | `#e5786a` (6.7:1) |
| J | teal `#2e7d84` (4.4:1) | `#5ab5ba` (8.1:1) |
| L | umber `#6f5a43` (6.0:1) | `#b8a184` (7.8:1) |
| O | slate blue `#3f5fa0` (5.7:1) | `#86a2e0` (7.7:1) |
| S | ochre `#a07a12` (3.6:1) | `#d6b044` (9.4:1) |
| T | moss `#587a2e` (4.5:1) | `#88bf74` (9.0:1) |
| Z | plum `#7e4a8a` (6.0:1) | `#bd8cc7` (7.2:1) |

Every colour is ≥ 3:1 against the well (WCAG 1.4.11 for graphics), so a 2 px
ghost outline stays visible. The closest pair is O/Z (OKLab distance 0.11 light,
0.09 dark), so the seven stay distinguishable for typical colour vision. Shapes,
not colours, carry the game information, so colour-vision differences do not
block play.
A cell with `is-fill` / `is-cur` / `is-ghost` but no `data-piece` falls back to
the old ink block colour.

---

## 6. UI copy (Japanese)

Title `BLOCK DROP`; subtitle 「横一列をそろえて消そう」; buttons スタート / つづける /
はじめから / もう一度 / 一時停止; overlay headings 一時停止中 / ゲームオーバー;
labels つぎ / スコア / ライン / レベル / ハイスコア / ハイスコア更新;
pad labels 左 / 下 / 右 / 落とす / 回転.

---

## 7. Platform

- Files at repo root: `index.html`, `styles.css`, `app.js`, `engine.js` (+ any
  modules Astra adds). No build step. `.nojekyll` optional (no `_` files).
- CSP in `index.html`:
  `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:;
  base-uri 'none'; form-action 'none';` (keep the trailing `;`).
  Consequences: no inline scripts/styles, no fetch/XHR/WebSocket/beacons, no
  external anything. Test tools that inject `<script>` tags need a CSP bypass;
  CDP `Runtime.evaluate` is unaffected.
- Host note: on this Windows host the antivirus (Kaspersky) rewrites plain-http
  pages, adding its own host to every CSP directive and appending
  `connect-src …`. The trailing `;` keeps that rewritten policy well-formed, so
  there are no CSP console errors locally. This affects only machines with that
  software and is not a site issue.
- Favicon is an inline `data:` SVG (avoids a `/favicon.ico` request outside the
  repo path).
- Local testing: serve the repo over http, ideally under a subpath, e.g. a static
  server mapping `/<repo>/` → repo root, then open `http://127.0.0.1:<port>/<repo>/`.

---

## 8. Test acceptance

Engine (Node, no DOM) — owner: Astra

- E1 New game: empty 10×20 board, `score/lines = 0`, `level = 1`, state `playing`.
- E2 Spawn position per §2 for all seven pieces; spawn collision → `gameover`.
- E3 `move` blocked by both walls and by locked cells; returns `false` when blocked.
- E4 `rotate` cycles four orientations back to the start; O unchanged; wall clamp
  at both walls; blocked rotation leaves the piece unchanged.
- E5 Gravity table per §2 (level 1 = 1000 ms, level 2 = 723 ms, level 3 = 614 ms,
  floor 90 ms from level 15).
- E11 (SHOULD, if the engine exposes a landing helper) the landing position equals
  where `hardDrop()` locks the same piece, including next to walls and overhangs.
- E6 Clearing 1/2/3/4 rows scores 40/100/300/1200 × level and removes exactly those rows.
- E7 Level increases every 10 lines; gravity speeds up accordingly.
- E8 Soft drop +1/row; hard drop +2/row and locks at once.
- E9 7-bag: with a seeded RNG every aligned group of 7 deals all seven pieces.
- E10 `pause`/`resume` only from the right states; no input changes the board while paused.

Browser, through `index.html` served under a subpath — owner: Astra (UI owner
verifies layout items independently)

- U1 Loads with zero console errors; network requests are only same-origin
  `index.html`, `styles.css`, `app.js` and its relative modules (no 404s, no
  third-party hosts, no `/favicon.ico`).
- U2 `body[data-state]` follows ready → playing → paused → playing → gameover →
  playing via both buttons and keys (Enter, P/Esc).
- U3 `#board` has 200 `.cell`, `#next` has 8; after start exactly 4 `is-cur` cells
  and `#next[data-k]` is set; stats update after a line clear.
- U3a Colours and ghost (R9, R10): every `is-cur` cell has `data-piece` =
  `game.active.type`; every `is-fill` board cell's `data-piece` equals
  `game.board[row][col]`; every `#next .is-fill` has `data-piece` = `data-k`; no
  empty cell has `data-piece`. Ghost cells = the hard-drop landing cells minus the
  `is-cur` cells (so 4 − overlap; 0 when resting), all with the active letter; no
  cell carries two of `is-fill` / `is-cur` / `is-ghost`. Computed colours: the
  seven letters give seven different block backgrounds; a ghost cell's background
  is transparent and its outline uses the same letter's colour.
- U4 Keyboard: every key in §4 works; arrows/Space do not scroll the page; holding
  ← repeats; a mouse-clicked button does not react to a later Space.
- U5 Touch (real or emulated touch): tap ←/→/回転/落とす act once; holding ← repeats
  and stops on release; no double-tap zoom, text selection, context menu or
  pull-to-refresh on the pad or well.
- U6 Layout at 320×480, 360×640, 375×548, 390×664, 412×780 portrait and 568×260,
  844×340 landscape, plus 1280×720 desktop:
  no page scroll (`scrollHeight ≤ innerHeight`, `scrollWidth ≤ innerWidth`);
  well fully visible with 1:2 aspect and integer cell ≥ 12 px; every pad button
  ≥ 44×44 px, inside the viewport and not overlapping the well; overlay buttons
  fully visible; no clipped stat text. While playing, the pause button is visible,
  ≥ 44×44 px, inside the viewport, not clipped by the side panel, clear of the well
  and pad keys, its label on one line, and (touch layouts) in the top half of the
  side panel.
- U7 No motion: `document.getAnimations().length === 0` during play and after a
  line clear; computed `transition-duration` is `0s` on buttons.
- U8 Leaving the tab while playing pauses the game.
- U9 Best score survives reload; game still works with storage blocked.

Known gaps to state in any release report: iOS Safari is not available on this
Windows host (only emulated sizes); real multi-touch on physical devices.

---

## 9. Coordination

- File ownership: UI → `DESIGN.md`, `index.html`, `styles.css`.
  Astra → `app.js`, `engine.js`, tests, `README.md`, Pages config, `AGENTS.md`,
  `.qa/`. Neither side edits the other's files.
- Astra → UI: write requests or contract changes to `.qa/notes-for-ui.md`
  (git-ignored). UI answers by updating this file (see §10).
- UI → Astra: §10 below.

## 10. Status / notes for Astra

### 10.1 Current: follow-up 2026-11-29 (colours, ghost, slower start, pause)

Fixed contract (agreed with the user; Astra owns `app.js`, `engine.js`, tests,
README):

- **app.js:** add `data-piece="I|J|L|O|S|T|Z"` to every occupied `#board` cell
  (`is-fill` and `is-cur`) and every `is-fill` `#next` cell; remove it from empty
  cells. Mark the non-overlapping landing cells `cell is-ghost` with the active
  piece's `data-piece` (§3.1). Keep `is-fill` / `is-cur` and the existing `pause`
  action exactly as they are.
- **engine.js:** level 1 gravity 850 → 1000 ms; level 2+ unchanged (§2, E5).
- **UI (done in `index.html` / `styles.css`):** piece palette and ghost outline
  keyed on `data-piece`; the same pause button gets an icon and moves to the top of
  the side panel on touch layouts. No change to ids, `data-action`s or events.
- README: the rules text may mention the ghost and colours if you want; not
  required by the UI.

### 10.2 Historical: initial release (before the follow-up)

The entries below record the first release and its verification. They are kept
as-is for reference and were not re-run for the follow-up unless §10.1 says so.

- 2026-11-29: DESIGN.md, `index.html`, `styles.css` written to this contract.
  Contract mirrors `engine.js` as of 12:07; state names are the engine's.
- Engine note (non-blocking): `start()` does not check state; app.js guards it
  (already done in app.js `changeState`).
- UI-owner verification, 2026-11-29 (`app.js` as of 12:14, system Chrome headless
  via Playwright, repo served under `/simple_browser_txxxxs/` over http):
  - U1: zero console errors; requests are only `index.html`, `styles.css`,
    `app.js` and `engine.js`, with no 404s, no third-party hosts and no favicon request.
  - U2/U3: ready → playing → paused → playing → gameover → playing works by touch
    taps (touch contexts) and by keys (desktop); 200/8 cells, 4 `is-cur`, `data-k` set.
  - U5: one tap moves exactly 1 column; holding 左 260 ms moves 3 and stops on
    release; 回転 and 落とす fire once; computed `touch-action` none on keys/well,
    manipulation on body; `user-select` none; `overscroll-behavior` none.
  - U6: no page scroll, integer cells, 1:2 well, keys ≥ 44 px clear of the well,
    overlay cards fit, at 320×480 (19 px cells), 360×640 (23), 375×548 (22),
    390×664 (26), 412×780 (28), 568×260 (12), 844×340 (16), 768×1024 (36),
    1280×720 desktop (34; pad hidden, key list shown), plus dark scheme at 360×640,
    568×260, 1280×720.
  - U7: `getAnimations()` = 0 and `transition-duration` 0s in every state.
  - U4: arrows/Space don't scroll; Space after clicking スタート or つづける
    hard-drops (no re-activation); Tab skips pad/pause and reaches overlay buttons.
- **Resolved by Astra (app.js), per `.qa/notes-for-ui.md`:** desktop, mouse-click
  一時停止 → press Enter now resumes. app.js clears focus on state transitions and
  defers Enter only for buttons inside the visible overlay (the §3.2 rule); the
  mouse-pause/Enter regression passed in Astra's integrated keyboard run (not
  re-run by the UI owner).
- Not verified by the UI owner: real iOS Safari (not available on this Windows
  host), real devices and multi-touch, Firefox. Android: Astra verified only real
  Windows Chrome 158 with mobile viewport emulation and trusted touch events;
  native Android and physical handsets are unverified (the installed x86 Android
  images exited before boot and the host's emulator acceleration is unavailable).
