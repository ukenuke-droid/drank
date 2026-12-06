# HANDOFF.md — Drank

Updated at the end of every milestone. Read this together with `PROJECT.md`.

- **Repo:** https://github.com/ukenuke-droid/drank (public)
- **Live:** https://ukenuke-droid.github.io/drank/
- **Deploy:** every push to `main` runs `.github/workflows/deploy.yml` (npm ci → npm test → npm run build → GitHub Pages). Pages source is set to "GitHub Actions".

## Current status: M8 done — version 1.0.0, every milestone (M0–M8) built. What's left is Lukas's final iPhone check below.

## M8 — Polish

### What was built
- **Sound effects** (`src/audio/sfx.ts`, all Web Audio, numbers in `config.ts` `SFX`): **pour** (soft band-passed noise trickle for the stream's length, pitch rising as the target bottle fills, plus one little bubble "bloop" per unit), **glug** when he drinks (1–3 round, low-passed sine bloops chirping up, each a touch higher — cute, nothing bodily), **bottle-complete pop** (short sine pop + two tiny chime notes), **win jingle** (C–E–G–C arpeggio into a held C major chord, ~0.9 s, soft bell tones), and the M5 **boing** (only tuned: gain 0.16 → 0.14 and now goes through the shared output). Every sound goes through one gentle compressor so overlaps never clip. The game calls them only when Settings → Sound effects is on (`game.ts` `sfx()`); before the first touch, or with no audio at all, every function silently does nothing, and every sound has a visual twin (§10). Blips still have their own switch.
- **Screen transitions** (`main.ts` `show()`): the new screen fades and rises 14 px in over the old one (280 ms, ease-out), then the old one is removed. Taps are ignored for that moment (`#app.is-switching`), so a double tap can't hit both screens; a change during a change finishes the first one at once. Reduced motion: a plain 160 ms fade.
- **Update toast** (§10): `registerSW({ onNeedRefresh })` sets `updateReady`; a small dark pill **"Update ready · Reload"** appears in the main menu's top-left (HUD) — when the menu opens, or straight away if the menu is already showing. Never on the game, store or settings screens, so the app never reloads during a level. Reload flushes the save, then `updateSW(true)` (skip waiting + reload). The app also asks for a new build whenever it comes back to the front (`visibilitychange` → `registration.update()`, online only), so a Home Screen app that lives in the background still finds updates.
- **Final icons** (`scripts/make-icons.py`, `npm run icons`; replaces `make-icons.mjs`): Little Lukas with Lukas's real `happy.png` face — white sticker outline, soft shadow, pink cheeks — on a round Blueberry-blue shirt body, on the Soft Sky pastel gradient with a soft white glow behind the head. The head fills ~64% of the icon so it reads at Home Screen size (checked at 60 px). 180, 192, 512, and a maskable 512 with the figure inside the 80% safe circle. Opaque (iOS turns transparency black). Python + Pillow, like `process-faces.py`.
- **Game layout** (coordinator's note): mascot and board now share a `.play` box and `game.ts` splits it on resize (`LAYOUT` in config): the board gets the height its bottles need at full width-limited size (at most 60%), Little Lukas gets the rest up to 330 px (was capped at 260), and any spare height goes half above him (so a tall hat on a full belly clears the HUD) and half round the bottles. He stands at the bottom of his box, right above the bottles. During the tutorial 64 px are kept between him and the bottles for the wide bubble. At 390×844: 6 bottles → mascot 330 px (was 260) with ~50 px spare instead of ~160 px of gap; 12 bottles → 256 px (unchanged, the bottles need the room). The "Great Job!!" panel now sits at the top of the bottles instead of a fixed 41%, so it no longer covers the bigger Little Lukas. Also fixed: `Board.layout` forgot the 6 px under each bottle, so 2-row boards overflowed their zone by ~12 px.
- **Reduced motion audit** (§10): already done before — shorter confetti, half wobble, half jiggle, no idle sway, title bob off, still Undo pulse. Added now: plain fade for screen changes and the toast, half-size belly-button boing and refusal head shake, half-width store "not enough 😘" shake, no tutorial spotlight pulse or glide, no switch slide. `reducedMotion()` helper in `anim.ts`.
- **Performance pass**: everything already animates with transforms (WAAPI) or SVG transform attributes; no layout reads inside animation loops (layout is measured only on resize or at the start of a move). New: Little Lukas's loop drops to ~30 fps while only the slow breathing is moving (no spring, poke, talk, shake, wobble, drink or full-belly sway in the last 2.5 s) — halves the idle work on every screen; anything lively still runs every frame. The loop already stopped when its screen goes; timers check `isConnected`.
- **Tests**: `tests/sfx.test.ts` (every sound is silent and safe with no audio, pour pitch rises with the fill, one glug per unit max 3, the jingle is a C-major arpeggio under 1 s, gains stay soft). 130 tests total.
- `APP_VERSION` → **1.0.0** (also `package.json`).

### Decisions
- Real faces and their mouth lines were done in M4 (pulled forward), so M8 didn't touch them.
- The pour sound plays when the stream starts (not on tap), so it lines up with the water; the glug plays when his belly starts growing. No sound for select / illegal move / refusal (not in the M8 list; the visual shake is enough).
- The toast sits in the menu HUD's empty left side (clear of the title and the 😘 counter), not as a bottom toast over the Play button.
- Win jingle and confetti start together, 300 ms after the winning move (with his excited wobble).
- With 12 bottles on a small phone (375×667) a tall hat (chef, crown, party) on a **full** Little Lukas still reaches up behind "Level N" in the HUD (as accepted in M7; the HUD text stays on top and nothing is clipped). With 6–8 bottles there is spare room and it clears.
- Breathing and the tiny head bob stay on with reduced motion (§10 only asks for no idle sway; they are very slow and small).

### Unfinished / notes
- Nothing from M8's list is left in code. Verified in the browser at 390×844 with fake iPhone safe areas (47/34), 430×932 and 375×667: menu → Play (transition) → solved levels 9, 10 (+20 bonus), 11 with the solver → win panel under him, confetti, chips, Next Level → Menu → Store → bought Sunset (60 😘, asked once, equipped) → Back → Play: Sunset in the game. Full belly + Chef Hat at 6 and 12 bottles; the tutorial (Replay) with its bubble between him and the bottles; the update toast drawn on the menu and its Reload calling through. No console errors. Screenshots looked right.
- **Not checkable here**: every sound (no speakers in this environment — the code paths run, but the sounds themselves need ears), real smoothness (the pane was in the background, frames throttled), and the real service-worker update (this browser pane refuses to register service workers; the code is vite-plugin-pwa's documented `onNeedRefresh` / `updateSW(true)`). All three are on the checklist below.
- `npm audit`'s dev-only advisories from M0 were not acted on.

### Final iPhone checklist (Lukas, before giving it to Vicky)
Do this on **your** phone with the Home Screen app. Sound: ring/silent switch on ring, volume up.
1. **Get 1.0.0**: open the app. If the old build is showing, close it from the app switcher and reopen (this is the last time you need to: from now on updates announce themselves). Settings shows "Version 1.0.0".
2. **Icon**: delete the old Home Screen icon and add it again from Safari (Share → Add to Home Screen) — iOS caches the old icon otherwise. You should see Little Lukas with your face, sticker outline and blue shirt on pastel. Is it readable next to her other apps?
3. **Menu**: "Drank", Little Lukas says hi with blips and a flapping mouth. Poke his belly: squish, giggle, soft boing.
4. **Transitions**: Play / Home / Store / Back / Settings each glide in gently — no flash, no jump, no double screen.
5. **Play several levels** with sound on: pour = soft trickle with little bubbles, rising as the bottle fills; feeding him = soft "bloop bloop" glugs (cute, not gross?); finishing a bottle = a pop with a tiny chime; winning = a short happy jingle with the confetti. Anything too loud, too long or annoying after 20 levels? Tell me which.
6. **Sound off**: Settings → Sound effects off: no effects at all, blips still on; Voice blips off: silent speech, mouth still flaps. Flip the ring/silent switch to silent: the game is fully playable.
7. **Layout**: on a 6-bottle level he should be big, standing just above the bottles, without a big empty gap. On a 12-bottle level (81+, or `?debug=1` → Level 95 in Safari) everything fits. Feed him full while wearing the Chef Hat or Crown: nothing cut off. The "Great Job!!" card sits over the bottles, not over him.
8. **Tutorial**: Settings → Replay tutorial: the wide bubble sits between him and the bottles and never covers the highlighted bottle.
9. **Update toast**: after my next push (any change), open the app and go to the menu: "Update ready · Reload" appears at the top left (maybe after closing and reopening once). It must never appear during a level. Tap Reload: the app restarts on the new version, progress kept.
10. **Reduced motion**: Settings app → Accessibility → Motion → Reduce Motion on: screens just fade, no title bob, smaller wobbles, shorter confetti. Turn it back off.
11. **Offline**: airplane mode, close and reopen: still works.
12. **Smoothness**: pours, feeding, his breathing and the win celebration should feel smooth. Any stutter: tell me where.
13. **Handing it over**: on **her** phone, add to Home Screen from Safari (not a private tab), open it once from the icon, and let her start fresh — the tutorial plays on the first level. Don't use `?debug=1` on her phone (it's a separate save anyway). Don't tap Reset all progress there.
14. Optional before giving: add your inside jokes to `src/data/phrases.ts` and photo backgrounds (see M7 notes), push, and check the toast picks them up.


## M7 — Menu, store, settings (+ the §11 debug tools)

### What was built
- **Main menu** (`src/view/screens/menu.ts`, §6.1) is now the start screen: the title "Drank" (one letter per water colour of the equipped set, white sticker outline, gentle bob; still with reduced motion), Little Lukas in his equipped cosmetics on the equipped background (pokeable: same squash/boing/lines as in the game), a big pink **Play** button with "Level N", **Store** and **Settings**, the 😘 counter top right. He says a `menuGreet` line 600 ms after it opens. His shirt shows the current level's drink colour (in the equipped set).
- **Game HUD**: a round **Home** button in the left slot (works any time, also mid-level: every move is already saved; blocked only while the tutorial script is dimming the screen — Skip first). The win card's **Menu** button is enabled and goes to the menu (Next Level still goes on).
- **Store** (`src/view/screens/store.ts`, §8.4): Back, "Store", 😘 counter; Little Lukas on a stage at the top previewing whatever card is tapped (backgrounds repaint the whole store screen, colour sets change his shirt and show a strip of the 10 colours under him, cosmetics go on him); three tabs **Backgrounds / Colours / Little Lukas**; a 3-column grid of cards (drawn preview, name, and the price, "Owned" or "Equipped"); a bottom bar with the selected item's name and one button: **Buy · 60 😘** → a yes/no card "Buy for 60 😘?" (asked once) → bought, equipped straight away, counter counts down, `storeBuy` line + excited face; **Equip**; **Unequip** (cosmetics only); disabled **Equipped** (the equipped background / colour set: one is always equipped). Not enough 😘: no question, the price on the card and the button shake and he says a `storeBroke` line (worried face). `storeOpen` line when it opens. Pokeable.
- **`src/data/catalog.ts`** (§8.3): every starter item as one `{ id, kind, slot?, name, price, asset }` entry — 5 backgrounds, the 4 colour sets, 5 hats, 3 glasses, 2 neck items — plus pure helpers `getItem`, `itemsOfKind`, `STORE_TABS`, `isOwnedItem`, `isEquipped`, `equip`, `unequip`, `sanitizeEquipped`, `equippedCosmetics`.
  - **Backgrounds** are CSS drawn in code (`asset: { css }`: Soft Sky gradient, Sunset gradient with a soft sun, Picnic Blanket gingham, Starry Night navy→purple with a tiled star SVG and a moon, Hearts tiled pink and white hearts). An entry can instead be `asset: { image: 'photo.jpg' }` for a file in `src/assets/backgrounds/` (png/jpg/jpeg/webp/svg, shown cover-fitted; a missing file falls back to Soft Sky). `dark: true` switches the text that sits on the background (HUD level, title, settings note) to white (used by Starry Night). `src/view/backgrounds.ts` applies them.
  - **Cosmetics** are hand-drawn SVGs in `src/assets/cosmetics/<id>.svg` (200 × 200 box, centre = anchor; ink outlines like his body): Party Hat (striped cone, polka dots, ruffle, pompom), Beanie (lilac knit, ribbed cuff, pompom), Chef Hat (puffy toque, tiny heart), Flower Crown (leafy vine, five flowers), Crown (gold, pearls, heart jewel), Round Glasses (big pink frames, frosty lenses), Star Shades (gold frames, dark glossy stars), Heart Sunglasses (pink hearts), Bow Tie (pink polka dots), Cosy Scarf (red/cream stripes, tail with fringe). Each entry's `asset` = `{ file, x, y, scale, rotate? }`, placed on the hat / glasses / neck anchor by `src/view/mascot/cosmetics.ts` as an SVG `<image>`. `Mascot.setCosmetics(equipped)` draws them.
  - **His real glasses**: all three glasses are drawn big enough (≈ 94 units wide, his head is ≈ 92) with opaque lenses so they cover the photo's real frames completely (checked on the photo up close); the Round Glasses' lenses are frosty (94% opaque) for that reason.
  - **Hats and glasses ride the mouth flap**: they sit in a group that gets the face's hinged top-piece rotation (`Face.topTransform()`), so when he talks the hat and glasses move with his hair and eyes instead of floating still.
- **Colour sets** (`src/data/palettes.ts`, §8.2), 10 colours each with flavour names, spread round the colour wheel plus one dark and one light colour: **Pastel** (Strawberry Milk, Peach, Banana Cream, Pistachio, Mint Cream, Sky Soda, Lavender, Cotton Candy, Mocha, Earl Grey), **Juice Bar** (Watermelon, Mango, Pineapple, Kiwi, Aloe, Blue Raspberry, Açaí, Dragon Fruit, Tamarind, Coconut), **Neon** (Cherry Bomb, Blaze, Electric Lemon, Toxic Lime, Aqua Glow, Laser Blue, Ultraviolet, Hot Pink, Midnight, Moonbeam). Prices 100 / 120 / 150 (in the catalog). The game uses the equipped set (`createGameScreen(..., { look })`), so switching sets recolours a level in progress.
- **Settings** (`src/view/screens/settings.ts`, §8.5): Sound effects and Voice blips switches (saved at once), **Replay tutorial**, **Reset all progress** (two yes/no cards: "Reset all progress?" then "Are you really sure?"), the note "Always open the game from the Home Screen icon. Progress is saved on this phone only." and "Version 0.7.0". Uses the equipped background.
- **Replay tutorial** (§7): level 1's fixed layout with the full script, as a side level: nothing is saved, the level number doesn't change, `onWin` returns an empty reward (no chips, no kisses). Next Level then goes to her real current level; Menu/Home to the menu.
- **`src/main.ts`** is now a small screen manager (menu / game / store / settings), with one `look()` = `save.equipped` for every screen. Purchases: `purchase()` → copy `kisses`/`owned` → `equip()` → save and flush at once. At boot `sanitizeEquipped` fixes equipped ids that aren't owned or don't exist.
- **Shared bits**: `src/view/pokeReaction.ts` (`createPoker`, the §5.6 poke used by game, menu and store; game.ts uses it now), `src/view/dialog.ts` (`confirmDialog`, the cute yes/no card).
- **Debug tools** (§11, `?debug=1` only; `src/dev/debug.ts`, its own chunk): a "Debug" button bottom-left opens a panel with **Level [n] Go** (jumps there, drops the level in progress), **+100 😘 / +1000 😘**, **Fill Little Lukas** (every drink-colour unit leaves the bottles and goes into him; undo history cleared), **Show solution** (the solver's moves from the current position, e.g. "1→4, feed 2, …", bottles counted from 1), **Face Tuner**.
- **Tests**: `tests/catalog.test.ts` (every §8.3 item with its slot and price, every cosmetic file exists in a 200 box, colour sets in the catalog with §8.2 prices, unique ids/tabs, default save owns the free items, palettes: 10 colours, ids 0–9, unique names, Classic exactly as the spec, **every pair of colours in a set at least 85 apart** (redmean distance), equip/unequip/one-per-slot, buy → equipped, broke, sanitize, drawing order, debug fill and move format); the speech test now checks the 60-char limit with the longest flavour name of **all** sets ("Strawberry Milk"). 125 tests total.
- `APP_VERSION` → **0.7.0** (also `package.json`).

### Decisions
- **Store cards react to `click`, not `pointerdown`**, so a finger scrolling the grid doesn't pick a card (§10 says pointerdown for game input; the store grid is a scrolling list). Everything else still uses pointerdown.
- **Tapping a card previews it** and a second tap on the same card stops previewing. With nothing selected the bar says "Tap something to try it on!" (the only new line of UI text besides the buttons/dialogs). Leaving the store drops the preview.
- **Free items count as owned** (Soft Sky, Classic) whatever the save says.
- **`storeBuy` and `storeBroke` ignore the 6 s cooldown** (direct answers to her tap; otherwise the `storeOpen` line would silence them for 6 s). `menuGreet` / `storeOpen` keep it (they are the first line on a fresh screen anyway).
- **Reset all progress keeps the two sound switches** (preferences, not progress); everything else goes back to a fresh save (level 1, tutorial again, 0 😘, only the free items, stats 0). It then shows the menu.
- **Home during a level** just leaves; the level stays saved and Play resumes it exactly.
- **The menu/store Little Lukas** wears the current level's drink colour and is always empty (fill 0).
- **Cosmetic placement numbers** (`x`, `y`, `scale`, `rotate` per entry) were tuned by eye on the real photo at 3× size; neck items don't grow with his belly (looked fine at full).
- Small SVGs get inlined by Vite as data URLs (under 4 KB); larger ones are emitted as files and precached. Both work offline.
- The HUD now sits above the mascot zone (z-index), because a tall hat on a full Little Lukas reaches up behind "Level N".
- Pastel/Juice Bar colours were adjusted after looking at them on a 12-bottle level (the two pinks in Pastel, Watermelon vs Dragon Fruit) — that's what the 85-distance test guards.

### Unfinished / notes for the next milestone
- Nothing from M7's list is left. Verified in the browser at 390×844 (and the store at 375×667, where the grid scrolls): with debug +1000 😘 bought every one of the 19 paid items through the store UI (balance went down by exactly the prices), each card went Owned/Equipped; looked at each cosmetic on him up close and every background and colour set on a 12-bottle level; equipped Starry Night + Juice Bar + Chef Hat + Heart Sunglasses + Bow Tie → they show on the menu and in the game (also when full) and stay after a reload; Home and the win card's Menu go to the menu; Replay tutorial played to a win → no chips, `level` and `kisses` unchanged, Next Level → her real level; Reset → two questions (Cancel keeps everything), then a fresh save on the menu; buying Sunset with 0 😘 → no question, "We need more kisses!"; poke on the menu counted in `stats.pokes`; debug Show solution / Fill / Level jump / +😘 work. No console errors. **Not checkable here: smoothness, the shake, and how the menu feels on the phone (background pane).**
- M8: the update toast goes on the menu (`createMenuScreen` root); screen transitions can wrap `show()` in `main.ts`. A purchase could reuse `runConfetti` if wanted (not in the spec, not done).
- Lukas can add a photo background: drop `src/assets/backgrounds/<file>.jpg` and add `{ id: 'bg-<name>', kind: 'background', name: '…', price: N, asset: { image: '<file>.jpg' } }` to `CATALOG`.

### Check on the iPhone (Lukas)
1. Close and reopen the app from the Home Screen (maybe twice) to get v0.7.0 (Settings shows "Version 0.7.0"). It now opens on the **main menu**: "Drank", Little Lukas saying hi, **Play (Level N)**, Store, Settings, your 😘.
2. Poke him on the menu. Tap Play: your level resumes where you left it. The house button top left goes back to the menu.
3. **Store**: tap cards in each tab and watch him try things on (backgrounds change the whole screen; colour sets show a strip of colours under him). Buy something cheap (Party Hat, 40 😘): "Buy for 40 😘?" → Buy → he says "For me? I love it!", the counter goes down, the card says Equipped. Try something too expensive: the price wiggles and he says "We need more kisses!". Equip / Unequip a hat.
4. Play a level with the hat on: it should be on him in the game too, sit nicely on his head and move with his head when he talks. Close the app fully and reopen: still on.
5. To test everything without earning 😘: open https://ukenuke-droid.github.io/drank/?debug=1 in **Safari** (not the Home Screen app), tap **Debug** → +1000 😘, buy everything. (That Safari copy has its own save, separate from the Home Screen app.)
6. **Settings**: switches for sound effects and voice blips; Replay tutorial (your level number and 😘 don't change); Reset all progress asks twice (don't do it on Vicky's phone!).
7. Watch for: do the glasses cover your real glasses nicely on every face (talking too)? Hats sitting right? Any colour in Pastel / Juice Bar / Neon too close to another one on the phone? Is the store grid easy to scroll? Is the 😘 counter or the moon in Starry Night in the way?


## M6 — Level complete and kisses

### What was built
- **`src/core/economy.ts`** (pure, tested): `levelReward(level, firstTutorial)` → `{ parts, total }` with one part per reason (`level` +10, `tenth` +20 on every level that is a multiple of 10, `tutorial` +25 the first time level 1 is finished); store helpers for M7: `isOwned`, `canAfford`, `purchase(kisses, owned, { id, price })` → `{ ok: true, kisses, owned }` or `{ ok: false, reason: 'owned' | 'broke' }` (never mutates, never below 0). Values in `config.ts` `REWARDS`.
- **Kisses saved**: `main.ts` `onWin` adds `reward.total` to `save.kisses` (with `tutorialDone`, `level`, `levelsCompleted`) and flushes at once, then returns the reward to the game screen. Kisses are only ever added there (§8.1: undo/restart can't farm them; a won level can't be replayed).
- **😘 counter** in the HUD's right slot (`KissCounter` in `celebrate.ts`: white pill, emoji + number, tabular digits). The HUD is now a 3-column grid (left slot empty for M7's Home button).
- **Win sequence** (§6.4), `game.ts` `checkWin()` + `src/view/celebrate.ts`:
  1. Input locked on the winning move (`won` flag; only Next Level works afterwards, once it is showing). Wait 300 ms.
  2. `mascot.celebrate()`: `excited` face (held until the next level) + **happy wobble** (`src/view/wobble.ts`, pure: two side-to-side sways of ±6° that die away, pivoting at his feet, and two small hops of up to 9 viewBox px; 1.4 s; half size with reduced motion). Drawn on the mascot's sway group, so it adds to the full-belly sway. He says a `win` line ("You did it, {name}!" / "Best drink ever!").
  3. A white panel over the board (Little Lukas stays in view above it) with **"Great Job!!"** in pink that bounces in (scale 0.3 → 1.12 → 0.96 → 1, 650 ms). Confetti (`canvas-confetti`) on **one full-screen canvas** created once for the app (`.confetti`, pointer-events none): one big burst, then small bursts from both sides every 220 ms for **2.5 s**, in the level's own water colours. Cleared when the next level appears.
  4. One chip per reward part ("+10 😘", "+20 😘 Level bonus!", "+25 😘 Tutorial bonus!") pops up in the panel, 450 ms apart, and flies in an arc to the counter (650 ms); each landing pops the counter and counts it up (450 ms). Count-ups queue, so two chips never fight.
  5. The chips area closes and **Next Level** (primary) and **Menu** (disabled) slide in.
- The M1 placeholder win card is gone. Types for canvas-confetti: `src/types/canvas-confetti.d.ts` (a small local `declare module`, only what is used). `canvas-confetti` ^1.9.4 is in `dependencies`.
- **Tests**: `tests/economy.test.ts` (§8.1 values, normal / every-10th / first-tutorial rewards, purchase ok / broke / already owned / free / no mutation, wobble starts and ends at rest + sways both ways + exactly two bounces + smaller with reduced motion, celebration timeline order). 107 tests total.
- `APP_VERSION` → **0.6.0** (also `package.json`).

### Decisions
- **Menu is disabled** (greyed out) until M7 builds the menu; simplest and honest. M7: enable it (remove `disabled` in `createWinOverlay()`, handle `data-action="menu"` in `game.ts`'s `won` branch next to `next`).
- **Kisses are saved the moment the level is won**, before the celebration plays. Closing the app during the celebration keeps them and reopens on the next level (as in M2).
- **The `win` line ignores the 6 s cooldown** (it is the payoff, 100% in §5.5, and a `drink`/`bottleDone` line a few seconds earlier would otherwise silence it). Its face is not taken from the trigger; `mascot.celebrate()` holds `excited` until the next level.
- **Reward chips**: one chip per part (not one "+35" chip), so Vicky sees why she got the bonus. Labels "Level bonus!" (every 10th) and "Tutorial bonus!" are the only new text.
- **Every-10th bonus** is for levels 10, 20, 30… (`level % 10 === 0`). Level 1 can never also be a 10th level.
- **The first-tutorial bonus** is given when level 1 is won on a save with `tutorialDone: false`, also if the script was skipped (Skip only ends the script; finishing level 1 is what counts, §7). M7's Replay tutorial must not call `levelReward` (its hooks give nothing).
- **Skip pill moved** to just under the HUD's right side (`top: 50px`, was 7px) because the 😘 counter now has that slot.
- **Reduced motion** (§10): confetti 0.9 s with 40% of the pieces, banner fades instead of bouncing, wobble half size.
- The win overlay has no background tint (it only catches taps); the panel is 94% white and sits at 41% of the screen height, so the board shows faintly underneath and Undo/Restart stay visible but do nothing.

### Unfinished / notes for the next milestone
- Nothing from M6's list is left. Verified in the browser at 390×844 (and the panel at 375×667): fresh save → Skip → won level 1 → chips "+10 😘" and "+25 😘 Tutorial bonus!", counter 0 → 35, `kisses: 35`, `tutorialDone: true`, `level: 2`; reload → counter 35 on level 2; won level 2 → "+10 😘" → 45; Next Level → level 3, overlay gone, confetti cleared; set `level: 10` in the save → won → "+10 😘", "+20 😘 Level bonus!" → 75; then level 11 → "+10 😘" only → 85. Screenshots looked right: excited face + "You did it, Vicky!", Little Lukas mid-hop, confetti in the level colours, a chip flying to the counter. No console errors. **Not checkable here: smoothness of the confetti, wobble and chip flight (background pane, throttled frames).** The first try found a real bug (a second count-up cancelled the first's frame loop, so the buttons never appeared); fixed by queueing count-ups, each with a timer fallback.
- M7: the menu shows the same counter: `new KissCounter(save.kisses)` and append `.el`. Store purchases: `purchase(save.kisses, save.owned, item)` then copy `kisses`/`owned` into the save. Confetti can be reused for purchases with `runConfetti(colors, ms, reduced)` if wanted (not in the spec).
- `?debug=1` "add 😘" (§11) is still not built (debug tools beyond the Face Tuner were never built). To test, edit `kisses` in the `sipsort.save` localStorage entry.

### Check on the iPhone (Lukas)
1. Close and reopen the app from the Home Screen (maybe twice) to get v0.6.0. Your 😘 counter (top right) starts at 0 on an existing save: kisses only come from levels won from now on.
2. Win a level. About a third of a second after the last move: Little Lukas makes his excited face, wiggles side to side with two little hops, and says "You did it, Vicky!" or "Best drink ever!"; "Great Job!!" bounces in; confetti in the level's colours for about 2.5 s.
3. "+10 😘" pops up and flies to the counter, which pops and counts up. Then **Next Level** and a grey **Menu** (the menu comes next milestone). Tap Next Level.
4. On level 10, 20, 30…: a second chip "+20 😘 Level bonus!". (The "+25 😘 Tutorial bonus!" only shows on a fresh save's first level 1 win.)
5. Win a level, then swipe the app away while the confetti is still going. Reopen: the counter keeps the new total and you are on the next level.
6. Watch for: is the confetti smooth or does it stutter on the phone? Does the chip fly nicely to the counter (not off to the side, not hidden under the notch)? Is the wobble cute, not too much? Does the tutorial's Skip pill (under the counter) sit OK?


## M5 — Poke, tutorial, idle

### What was built
- **Poking** (§5.6): the belly hit area is an invisible ellipse (`.b-hit`, `data-belly`) on top of the torso in `body.ts`, 6/4 units bigger than the body, following its size. With no bottle selected, tapping it pokes (the head and the rest of him do nothing). `Mascot.poke()`: the torso squashes (scaleX 1.08 / scaleY 0.94 at empty, from the ground up, the head rides down with it) and springs back with a dying jiggle, inside the existing animation loop (combined with breathing). Fuller = bigger (×1 → ×1.5) and slower (550 → 950 ms); half size with `prefers-reduced-motion`. Face: `surprised` 600 ms, then `giggle` 1 s, then neutral. `src/view/poke.ts` (pure, tested): `pokeSquash()`, `jiggleMs()`, `PokeTracker` (which line a poke may get).
- **Boing** (`src/audio/sfx.ts`, `playBoing(fill)`): soft sine that springs up, wobbles (14 Hz vibrato) and droops; 620 Hz / 320 ms at empty → 300 Hz / 460 ms at full; gain 0.16. Respects `save.settings.sfx`. Numbers in `config.ts` `BOING`.
- **Poke lines**: `poke` (100% until his first poke line of the level, then 60%), `pokeFull` (60%, while fill = 1), `pokeSpam` (the 5th poke within 3 s, 100%, then the count starts again). Poke lines don't set a face (the poke runs its own faces).
- **`stats.pokes`** +1 per poke, saved (debounced) via the new `GameHooks.onPoke`.
- **Stuck** (§3.5): after every pour/feed (and on resume) `session.stuck` → `worried` face + a `stuck` line + Undo pulses (`.btn.is-pulsing`: glow + slight scale; colour-only with reduced motion) until Undo or Restart.
- **Idle** (§5.5): a 1 s clock in the game screen; `idle` after 30 s and `sleepy` after 90 s with no touch, once per level each. Paused during the tutorial script, animations and the win card; coming back to the app resets the clock.
- **Tutorial** (§7): `src/data/tutorial.ts` holds the 8 steps (text, face, what it waits for: `tap` / `select` bottle / `pour` into bottle / `feed`), word for word from §7. `src/view/tutorialRunner.ts` (`TutorialRunner`) adds a dim layer to the game screen with a spotlight (a box-shadow cut-out) on the step's target (bottle 1, bottle 4, bottle 2, Little Lukas; for "tap anywhere" steps the spotlight sits on him while he talks; the thing to tap has a pulsing white ring), filters taps in the capture phase so only the highlighted thing gets through, and a **Skip** pill (top right) is always visible. The game screen reports `select` / `pour` / `feed` back to it with `notify()` after its animation. While he is still typing, the first tap shows the whole line instead of moving on.
- **Wide tutorial bubble**: tutorial lines use the same `Speech` bubble with class `speech--tutorial`: centred, up to 380 px wide (16 px text, tail pointing up at him), placed just under his feet over the gap above the bottles, so every tutorial line is 1–2 lines. Tutorial bubbles stay up until the next step (no 1.8 s fade). Normal lines are unchanged (beside the head, 60 chars).
- **Speech API changes**: `trigger(name, tokens, { chance?, face?, ignoreCooldown? })` (was a 3rd `chance` argument), `isTyping`, public `finish()`, `dismiss()` (now frees the bubble for a new line at once), `reposition()`, `clipLine()`; `maySpeak(..., ignoreCooldown)`.
- `main.ts` runs the tutorial when level 1 starts on a save with `tutorialDone: false` and no moves made. Finishing level 1 sets `tutorialDone` (already there since M2). `APP_VERSION` → **0.5.0**.
- **Tests**: `tests/poke.test.ts` (first-poke 100%, pokeFull, pokeSpam window and reset, squash start values, jiggle settles, bigger/slower when full, reduced motion, boing pitch), `tests/tutorial.test.ts` (the 8 spec lines and waits, lengths, the scripted moves are legal on the fixed layout, which taps are allowed), `maySpeak` cooldown skip. 94 tests total.

### Decisions
- **Tutorial lines may be longer than 60 characters**: §7's own lines are up to 64 ("Colours can only go on…" and "See my shirt?…"), so tutorial lines are capped at 80 (`SPEECH.tutorialMaxChars`) and shown in the wide bubble; every other line still gets cut at 60 and sits beside the head.
- **Skip** ends the script only; level 1 goes on as free play (the layout is the same). Nothing is saved for Skip (SaveV1 has no field for it; adding one needs a v2 migration), so if the app is closed before any move is made on level 1, the tutorial plays again next time. If a move was made, a reopened level 1 resumes as free play without the script.
- The last step ("…poke my tummy too.") lets its tap through to the game, so tapping his tummy there ends the tutorial and pokes him straight away.
- **Cooldown exceptions**: `pokeSpam` and `stuck` skip the 6 s cooldown (otherwise the first poke's line would always swallow the spam line, and the stuck hint could be silent). Everything else keeps M4's literal 6 s rule. "100% for the first poke each level" is read as "until a poke line has actually been said this level" (the cooldown can stop the very first one). `pokeFull` is a flat 60%, as in the table.
- **Fuller = bigger jiggle**: the squash at empty is exactly §5.6's 1.08/0.94; at full it is 1.5× that (1.12/0.91). Tunable in `config.ts` `POKE`.
- **The boing is built now** (§5.6), though M8 lists "boing" with the other sound effects; M8 only needs to tune it.
- **Stuck almost never happens**: I searched every reachable position of levels 1–6 (exhaustive) and 1.5 million positions each of levels 16, 31, 51 and 81: no stuck position at all (two empty bottles, and drink-colour tops can always be fed). The UI is there and was checked by forcing `Session.prototype.stuck` in the dev console. Don't be surprised if Vicky never sees it.
- Idle: once per level means once per game screen (a resumed or next level re-arms it). If the line was blocked (e.g. a line showing), it tries again on the next tick.

### Unfinished / notes for the next milestone
- Nothing from M5's list is left. Verified in the browser at 390×844 (and 375×667 for the bubble): fresh save → all 8 steps in order with the spotlight on the right thing each time, blocked taps (other bottles, Undo) did nothing, the pour and feed happened, tapping his tummy on step 8 ended the script with a poke ("Boop!", surprised → giggle); finished level 1 → `tutorialDone: true`, level 2; second fresh save → Skip on step 3 removed the dim/bubble/Skip and play went on; poke at full squashed for ~950 ms with "Careful, I'm full!"; 5 quick pokes → "Okay okay okay!"; `stats.pokes` counted; forced stuck → worried face, "Hmm... maybe try undo?", Undo pulsing, cleared by Undo; idle line at 30 s and sleepy at 90 s on level 2. No console errors. **Not checkable here: the boing sound and how smooth the jiggle looks (background pane).**
- M6: the tutorial bonus (+25 😘) goes where `onWin` sets `tutorialDone` in `main.ts` (only when it was false). The 😘 counter will want the HUD's right slot, where the tutorial's Skip pill sits (Skip is absolutely positioned at top 7 px, right 12 px: move it if they collide).
- M7 Replay tutorial: create the game screen on `TUTORIAL_LEVEL` with `createGameScreen(session, hooks, { tutorial: true, onTutorialEnd })` and hooks that don't save or reward (onWin must not change `level`). `TutorialRunner` itself knows nothing about saving. Menu/store pokes: call `mascot.poke()`, `playBoing(fill)` and a `PokeTracker` + `speech.trigger(line.trigger, tokens, { chance, ignoreCooldown, face: false })` like `game.ts` `poke()`.

### Check on the iPhone (Lukas)
1. Close and reopen the app from the Home Screen (maybe twice) to get v0.5.0. Your current save has `tutorialDone` from M2 if you already beat level 1, so **to see the tutorial**: delete the Home Screen app and add it again (that clears the save), or test in a Safari private tab first.
2. On a fresh start, Little Lukas says "Hi Vicky! I'm SO thirsty…" in a wide bubble under him, with everything else dimmed. Tap: the next line. Follow it: pick up bottle 1, pour into bottle 4, tap to continue, pick up bottle 2, tap him, tap, and on "Psst… you can poke my tummy too." poke his tummy. Check that tapping anything that is not highlighted does nothing, and the lines are easy to read.
3. On another fresh start, tap **Skip** (top right): the dimming goes away and you can play normally.
4. Poke his tummy when he is empty: he squishes and wobbles, makes a surprised face then giggles, and (sound on) a high little "boing". Feed him full and poke again: a bigger, slower wobble and a lower boing. Poke 5 times quickly: "Okay okay okay!".
5. Leave a level alone for 30 s ("Take your time, Vicky." / "Being round.") and 90 s ("Zzz… huh? I'm awake!" with the sleepy face).
6. Watch for: does the jiggle look cute and smooth (not jerky)? Is the boing soft enough? Do the surprised/giggle faces change at a good speed?


## M4 — Face and speech (+ Lukas's real faces, pulled forward from M8)

### What was built
- **Real faces**: `scripts/process-faces.py` (one-off, Python 3 + Pillow; not an npm dependency) turned the 8 raw cut-outs in `Lukas Faces/` (~1400×2100, git-ignored) into **512×512 transparent PNGs** in `src/assets/faces/real/` (~85 KB each, committed). Every head is trimmed to its alpha box, scaled to the **same visible area** (√ of the opaque pixel count = 335 px; "same height" would shrink the open-mouth faces), centred, top of head 14 px from the top. Saved as a 255-colour median-cut palette PNG + one transparent index (looks the same as RGBA at this size, 2.5× smaller; octree quantizing banded the skin, so it isn't used). Eye lines land within about ±12 px of each other. Re-run: `python scripts/process-faces.py` (reads `Lukas Faces/`, writes `src/assets/faces/real/`).
- **Placeholder faces**: 8 drawn SVGs in `src/assets/faces/placeholder/` (same 512 framing; mouth drawn on the 0.72 line), made by `scripts/make-placeholder-faces.mjs`.
- **`src/data/faces.ts`** (pure, tested): `Expression`, the §5.3 `FALLBACK` table, `resolveFace(want, real, placeholder)` (first of the fallback chain among the photos; if none, the same chain among the placeholders), `MOUTH_DEFAULTS` (§5.4 numbers), `REAL_OVERRIDES` / `PLACEHOLDER_OVERRIDES`, `mouthParams()`, `overrideFor()` (Face Tuner output), `FACE_BOX` (where the 512 image sits on the head) and `FACE_ANCHORS` (eye line, top, chin, cheeks).
- **`src/view/mascot/faceArt.ts`**: `import.meta.glob` on `faces/real/*.png` and `faces/placeholder/*.svg` (drop a PNG in, push, done). Each file is **baked once** on an offscreen canvas: white sticker outline (6 viewBox units, by stamping the white silhouette around 3 rings) + soft drop shadow (canvas `shadowBlur`) + the photo → blob URL. No SVG filters. `preloadFaces()` runs at boot.
- **`src/view/mascot/face.ts`**: `FaceSprite` = one face file as a South Park flap: jaw piece (below the mouth line, still) and top piece (above it, rotated up around `hingeX, mouthY` by `flapAngle × mouthOpen`), with the dark mouth interior + tongue from `mouthLeft` to `mouthRight` behind them, and the soft cheek blush (radial gradient) riding on the top piece. `Face` (replaces M3's `PlaceholderFace`, same interface: `el`, `setExpression`, `setMouthOpen`, `mouth`, plus `setBlush`, `toHead`, `ready`) builds one sprite per file and toggles which is shown (no image swapping, so no flicker).
- **Mascot** (`mascot.ts`): uses `Face`; blush opacity still follows bellyT (0.4 → 0.8) but is drawn by the face. New: `express(face, holdMs)`, `flap()` (mouth jumps to 1 and eases back to 0 over 70 ms, inside the existing animation loop; held at 1 while drinking), `headBox()` (for the bubble), `ready`. Glasses slot now sits on the photo's eye line, hat slot on the top of the photo head.
- **Speech** (`src/view/speech.ts`): bubble right of his head with a tail, typewriter (28 cps, +200 ms after `. , ! ?`), one blip + one mouth flap per letter (not spaces/digits/punctuation; the mouth flaps with blips off too), stays 1.8 s then fades; tap = show all, tap again = dismiss. A new line replaces the current one; priority tutorial > event > idle; 6 s between non-tutorial lines; per-trigger chance; never repeats the previous line of a trigger when it has others; `{name}`/`{color}` tokens. The bubble is sized to the whole line from the first letter (the untyped rest is invisible), so it doesn't jump while typing.
- **Audio**: `src/audio/audio.ts` creates/resumes the one `AudioContext` on the first `pointerdown`/`touchend`/`keydown` (plus a silent sample for older iOS) and again on later touches if iOS suspended it. `src/audio/blips.ts`: triangle, 55 ms, 5 ms attack then exponential decay, peak 0.12, 440 Hz × semitone `[0,2,4,5,7,9,11,12][charCode % 8]` ± 3%. Respects `save.settings.blips` (no Settings screen yet; it is `true`).
- **`src/data/phrases.ts`**: every §5.5 trigger with the starter lines. **`config.ts`**: `SPEECH` (timings, cooldown, 60 chars, 70 ms flap, `almostFullAt` 0.75), `BLIP`, `SPEECH_TRIGGERS` (chance, face, priority for all 17 triggers), `FACE_LOOK` (outline, shadow, mouth and blush colours). `APP_VERSION` → **0.4.0**.
- **Triggers wired** (game.ts): `levelStart` (600 ms after the level appears, also on resume), `drink` / `almostFull` / `full` (one per feed, after the bottle has returned: full beats almostFull beats drink; almostFull once per level, re-armed by Restart; full only when the level isn't won), `wrongColor` (with the existing yuck face + shake), `bottleDone` (not on the winning pour).
- **Face Tuner** (`?debug=1` → "Face Tuner" button bottom-left; `src/dev/debug.ts`, `src/dev/faceTuner.ts`, loaded as separate chunks only with the flag): every expression (marks fallbacks "→" and placeholders "(drawn)"), the face large with a draggable red mouth line, blue hinge dot and two green mouth-width bars, an Open slider, an Angle slider, **Test flap** (a real line's timing, with blips), Reset, and the full `REAL_OVERRIDES` text to paste into `data/faces.ts`. Edits only change the preview.
- **Tests**: `tests/faces.test.ts` (fallback chains, real → fallback photo → placeholder, a placeholder for every name, §5.4 defaults, overrides sane, tuner output) and `tests/speech.test.ts` (tokens, every line ≤ 60 chars with the longest names, §5.5 chances/faces/priorities, line picking, typewriter timing, which characters blip, blip pitch, cooldown and priority). 81 tests total.

### Decisions
- **Image processing uses Python + Pillow** (one-off script): none of the allowed npm packages can decode/resample PNGs, and no new npm dependency was added. Only needed again if the photos change.
- **Head size**: the photo head is oval, so it is taller than M3's round placeholder. `FACE_BOX.size` 148 → head ≈ 92 wide × 138 tall, chin where the old chin was (body geometry unchanged). That makes the head ≈ 52% of his height at half full (spec: "about 45%"); smaller made the face too small to read on the phone. Tune `FACE_BOX` in `data/faces.ts` if wanted (keep `y` so the chin stays at ≈ +52).
- **Mouth overrides** were set by measuring each photo's lip seam on enlarged crops and checked in the Face Tuner: `hingeX` 0.25 everywhere (0.20 is outside the jaw at mouth height), mouth lines 0.727–0.778. For the open-mouth photos (surprised, giggle, yuck) the line runs through the opening, so the upper lip/teeth lift with the top piece.
- **Gap filler**: rotating the top piece opens a wedge across the whole face, not just the mouth. Outside `mouthLeft..mouthRight` it is filled with a vertical smear of the row just below the mouth line (baked per face), so the cheeks and the white outline look continuous instead of showing the background.
- **Fallback when no photo in a chain exists**: the whole chain is tried among the placeholders. A real PNG that fails to decode is skipped (logged), not replaced by a placeholder.
- **Cooldown is literal** (6 s between the *starts* of non-tutorial lines, for every trigger, including the 100% ones). So e.g. a refusal within 6 s of the level-start line shows the yuck face and shake but says nothing. The face for a line is held for typing time + 1.8 s.
- **Bubble placement**: always to the right of the head, at least 140 px wide (`SPEECH.minBubblePx`). On a 390 pt phone there are ~140 px beside the head, so lines wrap to 2 lines at ~18 characters each and the bubble can touch the edge of his hair. The starter lines all fit in 2 lines; **60-character tutorial lines (M5) will take 3–4 lines** there — M5 may want a wider bubble for the tutorial (e.g. allow it to overlap the top of the board).
- Blush colour `#FF6FA0` with a soft radial gradient (max 45% alpha inside the gradient, then × the 0.4–0.8 bellyT opacity) so it reads as rosy cheeks on the photo, not paint.
- No `.claude/launch.json` (side session). I used the dev server already running for this folder at http://localhost:5173/drank/ .

### Unfinished / notes for the next milestone
- Nothing from M4's list is left. Verified in the browser at 390×844: photo face with sticker outline and blush on the body; level-start line types with the mouth flapping; refusal shows the yuck photo with "Only Blueberry today!"; feeding holds the mouth open (dark mouth + tongue visible) with the bottle at his mouth; the Face Tuner on every face, open and closed; removing `happy.png` and `yuck.png` made both fall back to `neutral.png` (tuner shows "happy →", "yuck →"); removing all photos switched to the drawn placeholders. No console errors. **Not checkable here: blip sound, and animation smoothness (background pane).**
- M5: `idle`, `sleepy`, `stuck`, `poke`, `pokeFull`, `pokeSpam` are already in `phrases.ts` and `SPEECH_TRIGGERS`; call `speech.trigger(name, tokens)` (pass a chance as the 3rd argument for "100% on the first poke"). Tutorial lines: `speech.say(text, 'tutorial')` (no cooldown, beats everything). Poke faces: `mascot.express('surprised', 600)` then `('giggle', 1000)`.
- M7 Settings: the blips switch is already read from `save.settings.blips`. Cosmetics: glasses slot is on the photo's eye line (he wears real glasses, so glasses cosmetics will sit on top of them).
- Other `?debug=1` tools from §11 (jump to level, add 😘, fill him, show the solution) are still not built.

### Check on the iPhone (Lukas)
1. Close and reopen the app from the Home Screen (maybe twice) to get v0.4.0. Little Lukas now has **your face**, with a white sticker outline, a soft shadow and pink cheeks.
2. A second after the level appears he says "I'm thirsty for …!" in a bubble beside his head. **Tap the screen once first** (sound only starts after the first touch), turn the ring/silent switch to ring, and check you hear little blips per letter while his mouth flaps.
3. Offer him a wrong colour: your "yuck" face, a head shake and "Not that one, silly!" (if he spoke in the last 6 s he stays quiet, on purpose).
4. Feed him: happy face with the mouth open while drinking; sometimes "Glug glug!"; at ¾ full "Room for a little more!"; when full (and the level isn't finished) the excited face with "I'm full! Sort the rest!".
5. Tap the bubble while it types: the whole line appears; tap again: it goes away.
6. Open https://ukenuke-droid.github.io/drank/?debug=1 in Safari (not the Home Screen app), tap **Face Tuner**, go through all 8 faces with **Test flap**. If a mouth line is off, drag it, copy the text box and send it to me (or paste it into `src/data/faces.ts`).
7. Watch for: does the face look like a cute sticker on the body (not a pasted photo)? Is the head the right size? Does the flap look funny-good, not creepy? Any stutter when he talks?

## M3 — Little Lukas's body

### What was built
- **`src/view/mascot/body.ts`**: `bodyGeometry(bellyT)` (pure, tested) turns bellyT into every §5.2 value: body 110×100 → 190×170, arms 20° → 60°, feet together → apart (±13 → ±30), sits 6 px lower when full, shirt hem covers everything until 0.5 then rides up to show the lower 30% of the belly at 1, belly button hidden → innie arc once exposed → outie from 0.85 (radius 5 → 8, with a highlight), blush opacity 0.4 → 0.8. `BodyView` draws feet, arms (with shirt sleeves), body, shirt (drink colour, clipped above a curved hem, darker hem band), exposed belly, belly button and the outline, back to front as §5.1. Also `darken()` and `BODY_COLORS`.
- **`src/view/mascot/face.ts`**: `PlaceholderFace`, a drawn smiley head (skin, brown hair, white sticker rim, soft shadow) with `setExpression(name)` (all §5.3 names accepted; draws neutral, happy and yuck, the rest fall back as in the §5.3 table) and `setMouthOpen(0..1)` (shut or open "o"). `mouth` = the mouth point, head-local. M4 replaces this class with the photo face; keep that interface.
- **`src/view/mascot/mascot.ts`**: `Mascot` replaces `PlaceholderJar` with the same role (`el` with `data-mascot`, `setFill(t, animate)`, `refuse()`, `mouthTarget()`), plus `drinkStart()` / `drinkEnd()`, `setShirtColor(hex)`, `bellyT`, and `slots` = `{ face, neck, glasses, hat }` anchor groups for M4/M7 (face: head-local, centre 0,0, radius `MASCOT.headR`; glasses: origin on the eye line; hat: origin at the top of the head; neck: under the chin on the body's centre line). Head parts order: face → blush → glasses → hat; the neck slot sits between the body and the head.
- **One animation loop** per mascot (requestAnimationFrame) drives everything: the belly spring, idle breathing (torso scaleY 1.00 → 1.02, 3 s loop, from the ground up; the head rides on top), a tiny head bob (1.5 px), the refusal head shake (pivots under the chin, 450 ms), the belly button **boing** (scale peaks ~1.5× then settles, 600 ms) and the gentle sway while full (±2.5°, 3.6 s, eases in). The loop stops when the game screen is removed.
- **Feed** (game.ts): `drinkStart()` before the bottle arcs up (happy face, mouth held open), the belly grows when the stream starts, `drinkEnd()` when the bottle has returned. The bottle's mouth now sits just above his mouth, tilted 70°, so the short stream lands in his open mouth.
- **Refusal**: yuck face (squinty `><` eyes, wavy mouth) for 900 ms and the head shake; the bottle is deselected (as before).
- **`src/view/anim.ts`**: `Spring` (fixed 1/240 s sub-steps, so it is frame-rate independent), `criticalDamping`, `clamp`, `lerp`, `progress`.
- **`src/config.ts`**: `MASCOT` holds every body number (the §5.2 table as `[at 0, at 1]` pairs, spring, breathing, bob, sway, boing, head shake). `ANIM.fillMs` is gone (the spring replaces it); `ANIM.refuseMs` 450, `ANIM.yuckMs` 900. `APP_VERSION` → **0.3.0**.
- **Tests**: `tests/mascot.test.ts` (9): the §5.2 table at 0 and 1, hem coverage/ride-up, belly button states and radius, smooth growth that stays inside the 300×300 box even with spring overshoot, head ≈ 45% of height, spring overshoot when growing / none when shrinking / frame-rate independence, `darken`. 63 tests total.

### Decisions
- **Spring**: stiffness 120, damping 12 when growing (overshoots ~12%, settles in ~0.75 s); **critically damped when shrinking**, so undo and restart shrink plainly with no bounce (§3.5). Body sizes and arm angle follow the overshoot (up to bellyT 1.2); hem, button, feet, blush and "sits lower" stay inside 0..1.
- **Head size**: radius 50 (100 px with a 6 px sticker rim), overlapping the body by 20. "About 45% of his height" is measured at half full (46%); it is ~52% when empty and ~40% when full, because the body grows and the head doesn't.
- **Belly button height**: 10% of the body height above its bottom, so the innie is visible at fill 0.75 (the hem has to clear it first). On 4-unit levels you see hidden (0.5) → innie (0.75) → outie (1); on 8-unit levels innie at 0.75 and outie at 0.875 and 1.
- **Boing** fires once when the fill becomes 1 (when the spring reaches 0.97), not on resume/redraw at full. **Sway** runs whenever the fill is 1 (also after resume) and is off with `prefers-reduced-motion`.
- The belly growth updates SVG shape attributes (ellipse sizes, clip paths) each frame while the spring moves, not CSS transforms: scaling would also stretch the outline, the belly button and the face. Breathing, bob, sway and shake are `transform` attributes on wrapper groups. Only ~20 attributes per frame; check smoothness on the phone.
- Hit area is still the whole mascot SVG square (same as the jar).
- Colours (skin `#F8CDAA`, ink `#4A3A50`, shoes) are in `body.ts` (`BODY_COLORS`), not `config.ts`.
- The placeholder expressions are drawn now only because §3.3 (yuck on refusal) and §6.3 (mouth held open) need them; speech, blips and the mouth flap are still M4.

### Unfinished / notes for the next milestone
- Nothing from M3's list is left. Verified in the browser at 390×844: level 1 fed 0 → 0.5 → 0.75 → 1 by tapping (shirt rides up, innie at 0.75, outie at full, nothing clipped); level 35 (8 units) resumed at 7/8 and fed to 8/8 by tapping, refusal shows yuck + shake and deselects; undo shrinks back. A contact sheet of every ⅛ step plus the overshoot peak looked right. The pane was in the background (rAF ~2 fps), so I checked timing by driving a mascot with a fake 60 fps clock: growth overshoot 1.06 at full, boing peak 1.48×, undo no overshoot. **Real smoothness still needs the phone.**
- M4: put the photo face into `slots.face` (head-local, centre 0,0, radius 50) or replace `PlaceholderFace` behind the same interface; `setMouthOpen` already exists for the flap, and `drinkStart`/`drinkEnd` set it. The blush is drawn by `mascot.ts` above the face, opacity from bellyT (§5.1/§5.2).
- M5 poke squash: apply it to the `mascot__torso` group (or add a wrapper); `Mascot.render` owns that group's `transform` for breathing, so combine them there.
- M6 happy wobble: same loop (add an envelope like the head shake).

### Check on the iPhone (Lukas)
1. Close and reopen the app from the Home Screen (maybe twice) to get v0.3.0. Little Lukas is now a little round guy in a shirt of the level's drink colour, with a placeholder cartoon face (your real face comes in M4).
2. Watch him for a few seconds: he should breathe gently and his head should bob a tiny bit.
3. Pick up a bottle with his shirt colour on top and tap him: the bottle swings to his mouth, his mouth opens, and his belly grows with a little springy bounce.
4. Keep feeding him: from halfway full his shirt starts riding up and his tummy peeks out; near full a small belly button shows and pops out with a "boing" when he is completely full. When full he sways gently side to side.
5. Tap **Undo** after a feed: he shrinks back smoothly with no bounce.
6. Offer him a wrong colour: squinty face and a little head shake, and the bottle drops back.
7. Watch for: stutter while he grows, anything cut off at the top/bottom/sides when full (especially on levels 31+ with two rows of bottles), and whether he looks cute enough.


## M2 — Endless levels and saving

### What was built
- **`src/core/rng.ts`**: `mulberry32(seed)`, `hash(...ints)` (murmur3-style mix → unsigned 32-bit seed), `randInt`, Fisher–Yates `shuffle`.
- **`src/config.ts`**: `SEED_BASE`, `PALETTE_SIZE = 10`, the §4.1 table as `DIFFICULTY` (rows with `minLevel`), `GEN_MAX_ATTEMPTS = 50`, `SOLVER_MAX_STATES = 150000`, `SOLVER_MAX_MS = 250`, `PREGEN_DELAY_MS = 500`, `SAVE_KEY = 'sipsort.save'`, `SAVE_DEBOUNCE_MS = 200`, `DEFAULT_BACKGROUND = 'bg-sky'`. `APP_VERSION` → **0.2.0** (also `package.json`).
- **`src/core/generator.ts`**: `generateLevel(n)` exactly as §4.2 (level 1 = `TUTORIAL_LEVEL`; seed `hash(SEED_BASE, n, attempt)`; pick `sort+1` distinct ids, one is the drink colour; shuffle units, deal 4 per bottle, append empties; reject solid bottles, fewer than `2 × filledBottles` colour changes, or solver failure; after 50 failures drop one sort colour). Also `difficultyFor(n)`, `colourChanges`, `buildCandidate`, `rejectReason`.
- **`src/core/solver.ts`**: `solve(def, start?, opts?)` → `{ moves, visited, overBudget }`. DFS + visited set, canonical key (sorted bottle strings + `#drunk`), forced feed, the three §4.3 prunings, budget 150k states / 250 ms. Tries pours onto matching colours before the (first) empty bottle. Moves use the real bottle indices, so they can be replayed with `rules.ts` (hint feature later).
- **`src/state/save.ts`**: `SaveV1` (§9 shape), `defaultSave()`, `migrate(raw)` (v1 read field by field: any malformed field falls back to its default, a malformed `session` is dropped; unknown version / non-object → null), `loadSave(storage?)` (missing/corrupt → fresh save; all reads in try/catch), `writeSave` (try/catch, returns false on failure), `Saver` (200 ms debounce, latest wins, `flush()`), `requestPersistentStorage()` (`navigator.storage.persist()`, never throws). Storage is injectable for tests.
- **`src/state/session.ts`**: `Session.resume(def, saved)` and `session.toSave()`. Resume checks the saved session fits the level (same level, same bottle count, capacity, and undoing every saved move must lead back exactly to the level's start); otherwise the level starts fresh. Also `getLevel(n)` (cached generator) and `pregenerateLevel(n, delay)` (a `setTimeout` after the level starts).
- **`src/main.ts`**: loads the save, starts `save.level`, resumes `save.session` if it fits. Saves (debounced) after every move, undo and restart; on win it records progress and flushes at once. Pending saves are also flushed on `visibilitychange → hidden` and `pagehide` (iOS can kill a background app inside the 200 ms window). First launch (or unreadable save) calls `navigator.storage.persist()`.
- **Game screen**: now takes a `Session` plus hooks (`onChange`, `onWin`, `onNext`). The placeholder "Great Job!!" card's button is now **Next Level**. A resumed level shows Little Lukas's (jar's) fill.
- **Tests** (54 total, ~0.5 s): `tests/generator.test.ts` (rng, difficulty table, solver on tutorial/impossible/budget, **levels 2–200 generate, pass every rejection rule, have the right unit counts, are identical when generated twice, and the solver's move list wins when replayed with the real rules**); `tests/save.test.ts` (first launch, round trip with session + undo, corrupt JSON, unknown version, throwing storage, field-by-field fallback, debounce + flush, session resume through JSON with feeds, resume rejection cases, `getLevel` cache).

### Decisions
- **Solver budget never matters in practice**: with 2 empty bottles these layouts are easy. Measured over levels 2–2000: the solver never rejected a layout, the hardest accepted level needed 104 states (~1 ms), and every level was accepted on attempt 0 or 1 (14 rejects in total, all "solid bottle" or "too few colour changes"). So the 250 ms time limit cannot make a slow phone generate a different level than the tests. If the difficulty is raised later (fewer empties), re-check this.
- When the fallback ("one fewer sort colour") runs out entirely, the generator returns the tutorial layout with the level's number instead of crashing. Never happens for any tested level.
- After the fallback, `attempt` restarts at 0 (seeds repeat, but with fewer colours the layouts differ).
- **Restart clears the undo history** (as in M1), and the saved session with it.
- **Winning saves immediately**: `level` +1, `stats.levelsCompleted` +1, `session` removed; finishing level 1 also sets `tutorialDone` (no kisses yet: M6). Closing the app while the "Great Job!!" card shows reopens on the next level.
- Default save: `owned: ['bg-sky', 'classic']`, `equipped: { background: 'bg-sky', colorSet: 'classic' }`, sounds on. The colour set id is the palette id (`'classic'`).
- A save with an unknown `version` is treated as unreadable (fresh save). Only v1 exists; the next shape change adds a `v1 → v2` step in `migrate()` with a test.
- No menu yet, so the app opens straight onto the current level (menu is M7). There is no debug level-jump yet (debug mode is not in M2); to test a later level in a desktop browser, edit `level` in the `sipsort.save` localStorage entry and reload.

### Unfinished / notes for the next milestone
- Nothing from M2's list is left. Verified in the browser at 375×812: won level 1 (tutorial solution) → save went to level 2 with `tutorialDone` → **Next Level** showed Level 2 with 6 bottles; set the save to level 35 (10 bottles, two rows of 5, 8 drink units), made 6 moves including 2 feeds, reloaded: same board, same jar fill, same 6-move undo history; Undo then walked back all 6 moves to the full starting layout. Animation smoothness was again not checkable (background pane).
- M3 replaces the jar; keep calling `jar.setFill(fillT())` on resume.

### Check on the iPhone (Lukas)
1. Fully close and reopen the app from the Home Screen (maybe twice) to get the new build. You may land on **Level 1** again (the old build had no saving).
2. Win level 1 (one way: 1→4, feed 2, feed 1, 3→1, feed 3, 3→4, 2→1, 2→4, 3→1). Tap **Next Level**: it should show **Level 2** right away, with 6 bottles.
3. Play a few levels. Each win should go to a new, different level. All levels should be solvable.
4. In the middle of a level, make a few moves (include feeding the jar), then swipe the app away in the app switcher. Reopen it: same level, same bottles, same jar fill. Tap **Undo** a few times: it should undo the moves you made before closing.
5. Win a level and, while "Great Job!!" is showing, close the app. Reopen: you should be on the next level.
6. **Restart** still resets the level to the same starting layout.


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
- **Placeholder icons** (replaced by the final icons in M8) in `public/icons/` (round Little Lukas silhouette: blue shirt, smiley head with white sticker outline and blush, pastel sky background). Generated by `scripts/make-icons.mjs` (`npm run icons`, no dependencies). Replace by swapping the PNG files (M8 final icons).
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
