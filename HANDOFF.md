# HANDOFF.md — Drank

Updated at the end of every milestone. Read this together with `PROJECT.md`.

- **Repo:** https://github.com/ukenuke-droid/drank (public)
- **Live:** https://ukenuke-droid.github.io/drank/
- **Deploy:** every push to `main` runs `.github/workflows/deploy.yml` (npm ci → npm test → npm run build → GitHub Pages). Pages source is set to "GitHub Actions".

## Current status: M1 done (pending the iPhone check below). Next: M2.

## M1 — Rules and a playable board

### What was built
- **`src/core/types.ts`**: `ColorId`, `Bottle`, `Move`, `LevelDef`, `LevelState` exactly as §9, plus `MoveResult` (`{ state, move }`).
- **`src/core/rules.ts`** (pure, immutable — never mutates its input): `initialState`, `topColor`, `topRunLength`, `isComplete`, `canSelect`, `pourCount`/`canPour`/`pour`, `feedCount`/`canFeed`/`feed`, `undoMove`, `isWon`, `hasLegalMove`, `isStuck`. Illegal pours/feeds return `null` and change nothing.
- **`src/state/session.ts`**: `Session` class holding the level def, current state and undo stack (`pour`, `feed`, `undo`, `restart`, `won`, `stuck`). **In memory only**; M2 adds saving/resume here.
- **`tests/rules.test.ts`** (32 tests): top run, complete bottles (4 drink units are not complete), pour rules (same colour / empty / min(run, space) / illegal cases / complete source), feed rules (whole top run, refusal), undo of pours and feeds (rules and Session), restart, win check, stuck check, and the tutorial layout played to a win by a 9-move solution.
- **`src/config.ts`**: `CAPACITY = 4`, `TUTORIAL_LEVEL` (§7 layout), `LAYOUT` (max 6 per row, max bottle width), `ANIM` (all §6.3 timings, lift 18 px, tilt 60°/70°), `DEFAULT_COLOR_SET`. `APP_VERSION` bumped to **0.1.0** (also `package.json`).
- **`src/data/palettes.ts`**: Classic set (§8.2) + `getPalette(id)`.
- **Game screen** (`src/view/screens/game.ts`, opened directly by `main.ts`): HUD ("Level 1"), mascot zone (34%), board zone (48%), Undo / Restart buttons (56 px tall). All input is `pointerdown` via one delegated listener; taps are ignored while a pour/feed animation runs. Tapping empty space deselects.
- **`src/view/board.ts`**: SVG bottles (64×220 viewBox, clip-path water, glass highlight), 1 row up to 6 bottles / 2 rows above (top row gets the extra one), sized to fit the zone. Animations, all transforms via the Web Animations API: select lift (18 px, 100 ms), pour (move beside target + tilt 60°, stream in the water colour, source units drain while target units rise, return; 150+170+130 = 450 ms), illegal-move shake on the target (200 ms), bottle-complete cap drop + sparkle (300 ms).
- **Placeholder Little Lukas** (`src/view/mascot/mascot.ts`, `PlaceholderJar`): a cute smiley jar outlined and filled in the drink colour; fill = `drunk / drinkUnits`, grows with a small overshoot, shrinks plainly on undo. Tap him with a bottle selected: drink colour → feed animation (bottle arcs up to the jar mouth, tilts 70°, stream, return; 220+250+180 = 650 ms); other colour → jar head-shake (300 ms) and deselect. Tapping him with nothing selected does nothing (poke is M5). M3 replaces the jar; keep its role (`el` with `data-mascot`, `setFill`, `refuse`, `mouthTarget`).
- **`src/view/anim.ts`**: `play()` (WAAPI → promise), `wait()`, easing constants.

### Decisions
- Tutorial colours: **A = Strawberry (0), B = Lemon (2), D = Blueberry (5, drink)**. Set in `config.ts` (`TUTORIAL_LEVEL`).
- `TUTORIAL_LEVEL` lives in `config.ts` (next to where the difficulty table goes in M2), not in `data/tutorial.ts` (that file stays for the M5 tutorial script).
- Empty bottles and complete bottles cannot be picked up (tapping them with nothing selected does nothing). Tapping a complete or wrong bottle as a target = illegal move (shake + deselect).
- Stuck = not won and no legal pour **or feed**; any legal pour counts (even pointless ones like moving a single-colour bottle into an empty one). The stuck *UI* (worried face, line, Undo pulse) is M5 — rules + tests only for now.
- Undo of a pour redraws instantly (no reverse pour animation); undo of a feed shrinks the jar fill with a plain animation (§3.5). Undo and Restart are ignored while an animation is running.
- Win (M1 placeholder): after 300 ms a white card with **"Great Job!!"** and a **Play again** button (restarts the level). The real celebration (§6.4, confetti, kisses, Next Level) is M6.
- HUD shows only "Level N" for now; the Home button (needs the menu, M7) and 😘 counter (M6) are left out, with empty slots kept on both sides.
- Background is the default Soft Sky gradient in CSS (store backgrounds come in M7).
- `.claude/launch.json` could not be created from this session (the side session is not allowed to edit `.claude/`). To preview, run `npx vite --port 5173` and open http://localhost:5173/drank/ .

### Unfinished / notes for the next milestone
- Nothing from M1's list is left. Not verified: real animation smoothness/timing. My browser check ran in a background pane where animations are throttled, so I verified game logic and final rendering (play to win, undo pour, undo feed, illegal pour, wrong-colour feed, Play again, 150 random rapid taps leave the board consistent), but not the 60 fps feel — check on the phone.
- M2: `Session` should gain save/resume (§9 `session` field holds `state` + `undo`), and `main.ts` should pick the level from the save instead of always `TUTORIAL_LEVEL`.

### Check on the iPhone (Lukas)
1. Close the Drank app fully (swipe it away in the app switcher) and reopen it from the Home Screen, maybe twice, until you see **Level 1** with a smiley blue jar and 5 bottles (the update only arrives after a full close).
2. Tap the first bottle: it should lift. Tap it again: it drops back. Tap it, then tap the 4th (empty) bottle: it should glide over, tilt, pour the two yellows in a stream, and go back — in about half a second.
3. Tap the 2nd bottle (blue on top), then tap the jar: the bottle should swing up to the jar, pour, and the jar should fill halfway with a little bounce.
4. Tap **Undo**: the jar should shrink back and the blue go back into bottle 2. Tap **Undo** again: the yellow goes back into bottle 1.
5. Try a wrong move (e.g. a red-topped bottle onto a yellow one): the target should shake and nothing moves. Select a non-blue bottle and tap the jar: the jar shakes "no".
6. Solve it (one way: 1→4, feed 2, feed 1, 3→1, feed 3, 3→4, 2→1, 2→4, 3→1). Finished bottles get a pink cap and a sparkle; at the end **"Great Job!!"** appears. **Play again** restarts.
7. Watch for: animations smooth (no stutter), nothing hidden under the notch or home bar, buttons easy to hit, bottles not too small.


## M0 — Scaffold and deploy

### What was built
- **Vite 8 + TypeScript 5.9 (strict)**, no framework. `npm run build` runs `tsc --noEmit` first, so type errors fail the build and the deploy.
- **Vitest 5**: `tests/` holds the tests (`vite.config.ts` → `test.include: tests/**/*.test.ts`). One trivial test (`tests/config.test.ts`) checks the names in `config.ts`.
- **vite-plugin-pwa 2** (`generateSW`): precaches every built file (`js, css, html, png, svg, jpg, jpeg, webp, ico, webmanifest, woff2`), `navigateFallback: index.html`, so the app loads with no network. Verified on the live site: the service worker activates with scope `/drank/` and the precache holds index.html, JS, CSS, manifest and all icons.
- **Manifest**: name / short_name "Drank", `display: standalone`, `orientation: portrait`, `start_url`/`scope`/`id` = `/drank/`, icons 180, 192, 512 and maskable 512.
- **Placeholder icons** in `public/icons/` (round Little Lukas silhouette: blue shirt, smiley head with white sticker outline and blush, pastel sky background). Generated by `scripts/make-icons.mjs` (`npm run icons`, no dependencies). Replace by swapping the PNG files (M8 final icons).
- **index.html**: `viewport-fit=cover`, no-zoom viewport, `apple-mobile-web-app-capable`, `mobile-web-app-capable`, status bar style `default`, `apple-mobile-web-app-title` "Drank", `apple-touch-icon` 180, title "Drank".
- **Shell CSS** (`src/styles/main.css`): fixed body, `100dvh`, `overflow: hidden`, `overscroll-behavior: none`, `touch-action: manipulation`, `user-select: none`, `-webkit-touch-callout: none`, no tap highlight; `#app` is padded with `env(safe-area-inset-*)` (also exposed as `--safe-top` etc.). `main.ts` also cancels `gesturestart` and `dblclick` to block iOS zoom gestures.
- **Placeholder screen** (`src/main.ts`): Little Lukas silhouette (SVG), "Drank", "Hi Vicky! Little Lukas is getting thirsty...", version `v0.0.1` at the bottom.
- **Folder layout from PROJECT.md §11**: every module exists as a stub (`export {};` plus a comment naming its milestone). Asset folders `src/assets/{faces/real,faces/placeholder,cosmetics,backgrounds}` exist with `.gitkeep`.
- **`src/config.ts`**: `APP_NAME = 'Drank'`, `PLAYER_NAME = 'Vicky'`, `MASCOT_NAME = 'Little Lukas'`, `APP_VERSION = '0.0.1'`.

### Decisions
- App name is **Drank** everywhere (manifest name/short_name, title, `APP_NAME`), replacing "Sip & Sort" from §10. The save key stays `sipsort.save` (§9).
- Vite `base` = `/drank/` (const `BASE` in `vite.config.ts`).
- **TypeScript is pinned to `~5.9`**: TypeScript 7.0.2 (latest on npm) was refused with HTTP 403 by the npm registry policy on this machine. Try upgrading later if wanted; nothing depends on 7.
- **PWA update mode is `registerType: 'prompt'`**, registered from `main.ts` with `registerSW({ immediate: true })` (`injectRegister: false`). A new deploy installs in the background and waits; it takes over only once every copy of the app is fully closed. M8 adds the "Update ready — Reload" toast on the menu by passing `onNeedRefresh` to that `registerSW` call. Until then, to get a new build on the phone: swipe the app closed from the app switcher and reopen it (may take two opens).
- `APP_VERSION` lives in `config.ts` and is bumped by hand (kept in step with `package.json` `version`).
- Workflow uses the current action majors: checkout v7, setup-node v7 (Node 24), configure-pages v6, upload-pages-artifact v5, deploy-pages v5.
- `.gitattributes` forces LF line endings (the project is edited on Windows).
- `Lukas Faces/` (raw photos, ~1400×2100) is in `.gitignore` and not in the repo. They still need cropping/scaling to 512×512 into `src/assets/faces/real/` (M4/M8).
- `canvas-confetti` is not installed yet; add it in M6 when the confetti is built. It has no bundled types and `@types/canvas-confetti` is not on the allowed list, so declare a small `declare module 'canvas-confetti'` in a `.d.ts` (or ask Lukas about adding the types package).

### Unfinished / notes for the next milestone
- Nothing from M0 is left except the on-phone check below.
- `npm audit` reports 4 moderate advisories in dev dependencies (build tooling only, nothing shipped to the phone). Not acted on.

### Check on the iPhone (Lukas)
1. In **Safari**, open https://ukenuke-droid.github.io/drank/ . You should see Little Lukas, "Drank" and "Hi Vicky!...".
2. Wait a few seconds (lets it save itself for offline), then Share → **Add to Home Screen**. The icon should be the round Little Lukas and the name "Drank".
3. Open it from the Home Screen icon: it should open **full screen** with no Safari address bar or toolbar, and the content should not sit under the notch / Dynamic Island or the home bar.
4. Try to pinch-zoom, double-tap, long-press the text and drag the page: nothing should zoom, select, pop up or bounce.
5. Close the app, turn on **Airplane Mode**, open it again from the Home Screen: it should still load.
6. Turn Airplane Mode off again.
