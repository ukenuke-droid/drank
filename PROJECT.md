# PROJECT.md — Drank

A water-sorting puzzle game for iPhone, installed from Safari to the Home Screen. It is a gift from Lukas to his wife, Vicky. The star of the game is **Little Lukas**: a round, cute cartoon guy with Lukas's real face, who sits at the top of the screen, drinks one colour of water, and gets rounder as he is fed.

Built by Claude Code from this file, one milestone at a time (see §12). Where this file gives a number or a rule, use it as written. Where it does not, pick the simplest option and note it in `HANDOFF.md`. Do not add features that are not in this file.

---

## 1. Summary

- **Genre:** water-sort puzzle with endless, randomly generated levels that are always solvable.
- **Twist:** one colour per level is not sorted into a bottle. It is fed to Little Lukas, whose shirt matches that colour. His belly grows as he drinks.
- **Win:** Little Lukas is full **and** every other bottle is sorted. Then "Great Job!!" and confetti.
- **Rewards:** kiss emojis (😘) are the currency, spent in a store on the main menu (backgrounds, water colour sets, cosmetics for Little Lukas).
- **Personality:** Little Lukas talks in short text bubbles with Animal Crossing-style voice blips, reacts when his tummy is poked, and gives the tutorial.
- **Platform:** iPhone Safari, standalone Home Screen web app, portrait only, fully offline. One player per phone. No accounts.

### Tone rules (apply to all art, text and sound)

- Cute, sweet and a little goofy. Vicky loves cute things; when in doubt, make it cuter.
- **Never gross.** No burps, no bodily noises, no bodily-function jokes. He is "full of water, round and happy".
- No jokes about weight, dieting or the player's skill. Never scold the player.
- No recorded voice. Speech is text bubbles plus blips only.

---

## 2. Tech stack

Same setup as the calorie tracker project.

- **Vite + TypeScript (strict).** No UI framework. Screens are plain TS modules that build DOM/SVG.
- **vite-plugin-pwa** for the manifest and service worker (precache everything; works in airplane mode).
- **Vitest** for the pure logic in `src/core/`.
- **GitHub Pages** via a GitHub Actions workflow. Vite `base` must equal `/<repo-name>/`. All asset paths must be relative or go through Vite imports.
- **Rendering:** SVG for bottles and Little Lukas. One full-screen `<canvas>` overlay for confetti.
- **Audio:** Web Audio API, synthesized in code. No audio files are required.
- **Storage:** `localStorage`, one versioned JSON save (§9).
- **Allowed dependencies:** `vite`, `typescript`, `vite-plugin-pwa`, `vitest`, `canvas-confetti`. Ask before adding anything else.

---

## 3. Game rules

### 3.1 Terms

- **Unit:** one layer of coloured water.
- **Bottle:** holds up to `CAPACITY = 4` units, stored bottom → top.
- **Sort colour:** a colour with exactly 4 units in the level. It must end up alone in one full bottle.
- **Drink colour:** the one colour Little Lukas drinks this level. It has `drinkUnits` units (4 or 8), mixed into the bottles like any other colour at the start.
- **Top run:** the group of same-coloured units at the top of a bottle.

### 3.2 Pouring (bottle → bottle)

1. Tap a bottle to select it (it lifts up). Tap it again to deselect.
2. Tap a second bottle to pour.
3. The pour is legal when: the source is not empty, the target is not full, and the target is empty **or** its top colour equals the source's top colour.
4. A legal pour moves `min(topRunLength, freeSpaceInTarget)` units.
5. An illegal pour does a small "no" shake on the target and deselects. No penalty.
6. A bottle holding 4 units of one sort colour is **complete**: it gets a cap and a sparkle, and can no longer be selected or poured into.
7. Drink-colour units can be poured between bottles like any other colour. A bottle of 4 drink-colour units is **not** complete; it must still be fed to Little Lukas.

### 3.3 Feeding (bottle → Little Lukas)

1. With a bottle selected, tap anywhere on Little Lukas.
2. If the bottle's top colour is the drink colour, he drinks the **whole top run**. He always has room for all of it.
3. If the top colour is any other colour, he refuses: `yuck` face, small head shake, a line from the `wrongColor` pool, and the bottle is deselected. Nothing moves.
4. With **no** bottle selected, tapping his belly is a poke (§5.6).

### 3.4 Winning

The level is complete when both are true:

- `drunk === drinkUnits` (Little Lukas is full), and
- every bottle is either empty or complete.

### 3.5 Undo, restart, stuck

- **Undo:** unlimited and free. It reverses the last move, including feeds (his belly shrinks back with a plain reverse animation; no spitting animation).
- **Restart:** resets the level to its starting layout (same layout, because levels are seeded).
- **Stuck:** when no legal move exists, Little Lukas shows the `worried` face, says a line from the `stuck` pool, and the Undo button pulses. Nothing is forced.
- There are no timers, lives, move limits, ads or fail states.

---

## 4. Levels

### 4.1 Difficulty table

Values live in `config.ts` as a table. Level 1 is the fixed tutorial layout (§7).

| Levels | Sort colours | Drink units | Empty bottles | Total bottles |
|---|---|---|---|---|
| 1 (tutorial) | 2 | 4 | 2 | 5 |
| 2–5 | 3 | 4 | 2 | 6 |
| 6–15 | 4 | 4 | 2 | 7 |
| 16–30 | 5 | 4 | 2 | 8 |
| 31–50 | 6 | 8 | 2 | 10 |
| 51–80 | 7 | 8 | 2 | 11 |
| 81+ | 8 | 8 | 2 | 12 |

Total bottles = sort colours + (drink units ÷ 4) + empty bottles. Never more than 12 bottles.

### 4.2 Generator (`core/generator.ts`)

Levels are deterministic: the layout of level `n` depends only on `n` and `SEED_BASE` in `config.ts`.

1. Look up the row for level `n`.
2. Create a seeded RNG (mulberry32) from `hash(SEED_BASE, n, attempt)`.
3. Pick `sortColours + 1` distinct colour ids from the 10 palette slots. Pick one of them as the drink colour.
4. Build the unit list: 4 of each sort colour, `drinkUnits` of the drink colour. Shuffle (Fisher–Yates). Deal 4 units per bottle. Append the empty bottles.
5. Reject the layout and retry with `attempt + 1` when any of these is true:
   - a bottle starts with 4 units of one colour;
   - the layout has fewer colour changes than `2 × filledBottles` (count neighbouring units of different colours inside each bottle);
   - the solver (§4.3) cannot solve it within its budget.
6. After 50 failed attempts, use the same row with one fewer sort colour and start again.

Generate the next level in the background (a `setTimeout` after the current level starts) so "Next Level" is instant.

### 4.3 Solver (`core/solver.ts`)

- Depth-first search over level states, with a visited set.
- Canonical state key: the bottle strings sorted alphabetically, plus `drunk`. (Bottle order does not matter.)
- **Forced move:** when any bottle's top colour is the drink colour, feed it first. Feeding is always safe.
- Pruning: never pour from a complete bottle; never pour a bottle that holds a single colour into an empty bottle; when several empty bottles are available, only try the first one.
- Budget: 150,000 visited states or 250 ms per attempt. Over budget counts as unsolvable.
- Returns the move list (used by tests now, and by a possible hint feature later).

---

## 5. Little Lukas (the mascot)

### 5.1 Look

- Chibi proportions: the head is about 45% of his total height.
- **Body is drawn in code as SVG** (so the belly can grow smoothly). **The face is a photo PNG** of Lukas (§5.3).
- Parts, back to front: feet, arms, body with shirt, exposed belly, belly button, neck cosmetic, head (photo), glasses cosmetic, hat cosmetic.
- The shirt is filled with the current drink colour. It changes every level.
- To make the photo sit well on a cartoon body: give the head a white "sticker" outline (6 px) and a soft drop shadow, and draw two soft pink blush circles on the cheeks.
- Bake the sticker outline **once per face at load** on an offscreen canvas. Do not use live SVG filters (slow on iOS).
- Idle: slow breathing (scaleY 1.00 → 1.02, 3 s loop) and a tiny head bob.

### 5.2 Belly growth

`fill = drunk / drinkUnits` (0 to 1). A spring-animated value `bellyT` follows `fill`, with a little overshoot each time he drinks. Everything below is driven by `bellyT`. Sizes are in the mascot's 300 × 300 viewBox.

| Part | At 0 | At 1 |
|---|---|---|
| Body width | 110 | 190 |
| Body height | 100 | 170 |
| Arm angle (out from body) | 20° | 60° |
| Feet | together | slightly apart, body sits 6 px lower |
| Shirt hem | covers the whole belly | from 0.5 upward it rides up, showing the lower 30% of the belly at 1 |
| Belly button | hidden under shirt | small "innie" arc once exposed; from 0.85 it becomes an "outie" (circle, radius 5 → 8, with a highlight) |
| Cheek blush | 40% opacity | 80% opacity |

At `fill = 1` the belly button pops out with a small "boing" scale overshoot, and he sways gently while idle. At the start of the next level he is back to normal size (just start the new level at 0; no deflate animation).

### 5.3 Face PNGs

Lukas supplies the faces. Until then, use built-in placeholder faces (simple drawn SVG smileys with the same names) so every milestone works without photos.

**Spec for each PNG (for Lukas):**

- 512 × 512, transparent background, head only (hair to chin), facing the camera.
- Same crop, scale and head position in every picture.
- Mouth closed or nearly closed where the expression allows (the mouth flap creates the opening).
- Even lighting.

**Files** go in `src/assets/faces/real/`. Load them with `import.meta.glob` so that dropping in a file and pushing is all it takes. A missing file falls back as shown.

| File | Used for | Fallback |
|---|---|---|
| `neutral.png` | default | (required) |
| `happy.png` | good moves, drinking, menu | (required) |
| `excited.png` | level complete, purchases | `happy` |
| `surprised.png` | first moment of a poke | `neutral` |
| `giggle.png` | after a poke | `happy` |
| `yuck.png` | wrong colour | `neutral` |
| `worried.png` | stuck | `neutral` |
| `sleepy.png` | idle for a long time | `neutral` |

### 5.4 Mouth flap (South Park style)

- Each face is drawn twice, clipped at a horizontal **mouth line**: a top piece (above the line) and a jaw piece (below).
- The jaw piece stays still. The **top piece is hinged**: it rotates up around the point (`hingeX`, `mouthY`) by up to `flapAngle`.
- A dark red mouth-interior shape sits behind both pieces, from `mouthLeft` to `mouthRight`, so the gap never shows the background.
- One value `mouthOpen` (0 to 1) drives the rotation. Speech and drinking set it.
- Defaults in `data/faces.ts`, as fractions of the image size: `mouthY 0.72`, `hingeX 0.20`, `mouthLeft 0.30`, `mouthRight 0.70`, `flapAngle 7°`. Each face can override any of them.

**Face Tuner (dev screen, `?debug=1`):** shows each face large, with a draggable mouth line, hinge point and mouth width, a "test flap" button, and a text box with the resulting override JSON to paste into `data/faces.ts`.

### 5.5 Speech

- Short text bubble next to his head, with a tail pointing at him. Maximum 60 characters, maximum 2 lines.
- **Typewriter:** 28 characters per second. `. , ! ?` add a 200 ms pause.
- **Voice blips:** one blip for each letter (not for spaces, digits or punctuation). Triangle wave, 55 ms, 5 ms attack then decay, peak gain 0.12. Pitch: 440 Hz shifted by a fixed step per letter (`charCode % 8` picks from the semitone list `[0, 2, 4, 5, 7, 9, 11, 12]`), plus ±3% random.
- **Mouth sync:** `mouthOpen` jumps to 1 on each blip and eases back to 0 over 70 ms. The mouth flaps even when blips are switched off.
- The bubble stays 1.8 s after the text finishes, then fades. Tapping the bubble shows the full text at once; tapping again dismisses it.
- A new line replaces the current one. Priority: tutorial > event lines > idle lines.
- **Do not let him chatter.** At least 6 s between non-tutorial lines. Each trigger has a chance (below).

All lines live in `data/phrases.ts`, one array per trigger, so Lukas can add inside jokes without touching code. Tokens: `{name}` = `PLAYER_NAME` ("Vicky"), `{color}` = the drink colour's flavour name (§8.2).

| Trigger | When | Chance | Face | Starter lines (placeholders) |
|---|---|---|---|---|
| `menuGreet` | main menu opens | 100% | happy | "Hi {name}! Ready to sort?" / "I'm so thirsty today." |
| `levelStart` | level begins | 100% | happy | "I'm thirsty for {color}!" / "{color}, please!" |
| `drink` | he drinks | 40% | happy | "Glug glug!" / "Mmm, more please!" / "So refreshing!" |
| `wrongColor` | refused feed | 100% | yuck | "Not that one, silly!" / "Only {color} today!" |
| `bottleDone` | a bottle completes | 35% | happy | "Nice one!" / "Look at you go!" |
| `almostFull` | fill first passes 0.75 | 100% | happy | "Room for a little more!" / "Getting so round..." |
| `full` | fill reaches 1, level not done | 100% | excited | "I'm full! Sort the rest!" / "So round. So happy." |
| `stuck` | no legal move | 100% | worried | "Hmm... maybe try undo?" |
| `idle` | 30 s with no input | 100%, once per level | neutral | "Take your time, {name}." / "I'll just be here. Being round." |
| `sleepy` | 90 s with no input | 100%, once per level | sleepy | "Zzz... huh? I'm awake!" |
| `poke` | belly poked | 60% (100% for the first poke each level) | giggle | "Hey! That tickles!" / "Boop!" / "Hee hee!" |
| `pokeFull` | poked while full | 60% | giggle | "Careful, I'm full!" / "Wobble wobble." |
| `pokeSpam` | 5 pokes within 3 s | 100% | giggle | "Okay okay okay!" |
| `win` | level complete | 100% | excited | "You did it, {name}!" / "Best drink ever!" |
| `storeOpen` | store opens | 100% | happy | "Ooh, shopping!" |
| `storeBuy` | item bought | 100% | excited | "For me? I love it!" |
| `storeBroke` | not enough 😘 | 100% | worried | "We need more kisses!" |

### 5.6 Poking

- Hit area: the belly. Works in the game (when no bottle is selected), on the main menu and in the store.
- Reaction: belly squashes (scaleX 1.08, scaleY 0.94) and springs back with a jiggle; face goes `surprised` for 600 ms, then `giggle` for 1 s; a soft "boing" (higher pitch when empty, lower when full); a line from the table above.
- The fuller he is, the bigger and slower the jiggle.
- Count pokes in the save file (`stats.pokes`). Nothing uses the number yet.

---

## 6. Screens and layout

Portrait only. Design for widths 375–430 pt. Use `100dvh` and the safe-area insets.

### 6.1 Main menu

- Title, Little Lukas (pokeable, wearing equipped cosmetics, on the equipped background).
- Big **Play** button showing "Level N".
- **Store** and **Settings** buttons.
- 😘 counter in the top right.

### 6.2 Game screen (top to bottom)

1. **HUD row:** Home button, "Level N", 😘 counter.
2. **Mascot zone (about 34% of the height):** Little Lukas centred, speech bubble beside him.
3. **Board zone (about 48%):** bottles. Up to 6 bottles in one row; 7–12 in two rows (top row gets the extra one). Bottles scale to fit the width.
4. **Bottom row:** Undo and Restart buttons, large and thumb-friendly.

### 6.3 Animations

| Action | Animation | Time |
|---|---|---|
| Select bottle | lifts 18 px | 100 ms |
| Pour | source moves beside the target, tilts 60°, a stream in the water colour, levels change, source returns | about 450 ms |
| Feed | bottle arcs up to his mouth and tilts 70°, mouth held open, stream into the mouth, belly grows with overshoot, bottle returns | about 650 ms |
| Bottle complete | cap drops on, sparkle | 300 ms |
| Illegal move | target shakes side to side | 200 ms |

Ignore taps on bottles while a pour or feed animation is running. Animate with transforms only. Target 60 fps.

### 6.4 Level complete

1. Lock input. Wait 300 ms.
2. Little Lukas: `excited` face and a **happy wobble** (belly sways side to side with two small bounces). No burp.
3. Banner with the exact text **"Great Job!!"** bounces in. Confetti for 2.5 s.
4. Reward: "+10 😘" (see §8.1) flies to the counter, which counts up.
5. Buttons: **Next Level** (primary) and **Menu**.

---

## 7. Tutorial (level 1)

Little Lukas teaches the game on the first play. Level 1 always uses this fixed layout (A and B are sort colours, D is the drink colour; bottom → top):

```
Bottle 1: A D B B
Bottle 2: B A D D
Bottle 3: A B D A
Bottle 4: (empty)
Bottle 5: (empty)
```

During scripted steps, only the highlighted thing accepts taps. Everything else is dimmed.

| Step | He says | Waits for |
|---|---|---|
| 1 | "Hi {name}! I'm SO thirsty. Let me show you how this works." | tap anywhere |
| 2 | "Tap a bottle to pick it up." (bottle 1 highlighted) | tap bottle 1 |
| 3 | "Now tap another bottle to pour." (bottle 4 highlighted) | tap bottle 4 |
| 4 | "Colours can only go on the same colour, or into an empty bottle." | tap anywhere |
| 5 | "See my shirt? That's the colour I drink! Pick up this bottle..." (bottle 2 highlighted) | tap bottle 2 |
| 6 | "...and tap me!" (Little Lukas highlighted) | tap him |
| 7 | "Yum! Fill me all the way up and sort the rest to win." | tap anywhere |
| 8 | "Psst... you can poke my tummy too." | tap anywhere, then free play |

- A small **Skip** button is always visible during the tutorial.
- Finishing level 1 sets `tutorialDone` and gives the tutorial bonus (§8.1).
- **Settings → Replay tutorial** runs it again as a side level. It does not change the current level number and gives no reward.

---

## 8. Kisses and the store

### 8.1 Earning 😘 (values in `config.ts`)

| Event | 😘 |
|---|---|
| Level complete | 10 |
| Every 10th level, extra | 20 |
| First tutorial completion, extra | 25 |

Kisses are awarded only at level completion, so undo and restart cannot be used to farm them. Kisses can only be earned by playing. There is no real money anywhere.

### 8.2 Water colour sets (`data/palettes.ts`)

Every set has exactly **10 colours**, each with a hex value and a flavour name. Levels store colour ids (0–9), so changing the set recolours a level in progress. All 10 colours in a set must be easy to tell apart on a phone at arm's length.

**Classic (free, default):**

| Id | Flavour name | Hex |
|---|---|---|
| 0 | Strawberry | `#E5484D` |
| 1 | Orange | `#F2913D` |
| 2 | Lemon | `#F5D547` |
| 3 | Lime | `#4CB86B` |
| 4 | Mint | `#3CC9C0` |
| 5 | Blueberry | `#3E7BFA` |
| 6 | Grape | `#8E5BD9` |
| 7 | Bubblegum | `#F27DB5` |
| 8 | Cola | `#8A5A3C` |
| 9 | Cloud | `#B8C0CC` |

Other sets to author in the same shape: **Pastel** (100 😘), **Juice Bar** (120 😘), **Neon** (150 😘).

### 8.3 Catalog (`data/catalog.ts`)

Data-driven: each item is one entry `{ id, kind, slot?, name, price, asset }`. Adding an item means adding one entry and one asset. Starter items are all drawn in code or SVG, so no outside art is needed.

**Backgrounds** (behind the whole game screen):

| Id | Name | 😘 |
|---|---|---|
| `bg-sky` | Soft Sky (pastel gradient) | free, default |
| `bg-sunset` | Sunset | 60 |
| `bg-picnic` | Picnic Blanket (gingham) | 80 |
| `bg-night` | Starry Night | 100 |
| `bg-hearts` | Hearts | 120 |

A background entry may also point at an image file in `src/assets/backgrounds/`, so Lukas can add personal photos later as unlockable backgrounds.

**Cosmetics for Little Lukas.** Three slots: `hat`, `glasses`, `neck`. One item per slot at a time. Each is an SVG in `src/assets/cosmetics/<id>.svg`, drawn in a 200 × 200 box and placed on a head or neck anchor point with an offset and scale from the catalog entry. The shirt is not a cosmetic; it always shows the drink colour.

| Id | Slot | Name | 😘 |
|---|---|---|---|
| `hat-party` | hat | Party Hat | 40 |
| `hat-beanie` | hat | Beanie | 60 |
| `hat-chef` | hat | Chef Hat | 80 |
| `hat-flowers` | hat | Flower Crown | 120 |
| `hat-crown` | hat | Crown | 250 |
| `glasses-round` | glasses | Round Glasses | 60 |
| `glasses-star` | glasses | Star Shades | 90 |
| `glasses-heart` | glasses | Heart Sunglasses | 100 |
| `neck-bowtie` | neck | Bow Tie | 50 |
| `neck-scarf` | neck | Cosy Scarf | 70 |

### 8.4 Store screen

- Opened from the main menu. Little Lukas stands at the top and previews whatever is tapped.
- Three tabs: **Backgrounds**, **Colours**, **Little Lukas**.
- Grid of cards: preview, name, and either the price, "Owned" or "Equipped".
- Tap a card → preview → **Buy** (asks once: "Buy for 60 😘?") → it is equipped straight away.
- Owned items: **Equip** / **Unequip** (backgrounds and colour sets always have one equipped).
- Not enough 😘: the price shakes and he says a `storeBroke` line.

### 8.5 Settings screen

- Sound effects on/off. Voice blips on/off (separate switches).
- Replay tutorial.
- Reset all progress (asks twice).
- A note: "Always open the game from the Home Screen icon. Progress is saved on this phone only."
- App version (so Lukas can tell which build a phone has).

---

## 9. Save data (`state/save.ts`)

One `localStorage` key, `sipsort.save`. Save after every move, purchase and setting change (debounced 200 ms). Wrap all reads and writes in try/catch; if loading fails, start a fresh save. Call `navigator.storage.persist()` on first launch.

```ts
type ColorId = number;                 // 0..9, index into the active palette
type Bottle = ColorId[];               // bottom → top, length 0..4
type Move = { from: number; to: number | 'guy'; count: number };

interface LevelDef {
  level: number;
  bottles: Bottle[];
  drinkColor: ColorId;
  drinkUnits: number;                  // 4 or 8
}

interface LevelState {
  bottles: Bottle[];
  drunk: number;                       // 0..drinkUnits
}

interface SaveV1 {
  version: 1;
  level: number;                       // current level, starts at 1
  kisses: number;
  tutorialDone: boolean;
  owned: string[];                     // catalog ids
  equipped: {
    background: string;
    colorSet: string;
    hat?: string;
    glasses?: string;
    neck?: string;
  };
  settings: { sfx: boolean; blips: boolean };
  session?: { level: number; state: LevelState; undo: Move[] };  // level in progress
  stats: { levelsCompleted: number; pokes: number };
}
```

Closing the app mid-level and reopening it resumes the same level with the same undo history. Any change to this shape needs a new version number and a migration function with a test.

---

## 10. iPhone and PWA details

- Manifest: `display: standalone`, `orientation: portrait`, name and short name "Sip & Sort", icons at 180, 192, 512 and maskable. Placeholder icon: Little Lukas's round silhouette.
- iOS meta tags for standalone mode and status bar. `viewport-fit=cover`. Pad with `env(safe-area-inset-*)`.
- Stop the page behaving like a web page: no pinch or double-tap zoom, no text selection, no long-press callout, no rubber-band scrolling (`touch-action: manipulation`, `user-select: none`, `-webkit-touch-callout: none`, `overscroll-behavior: none`, fixed body).
- Use `pointerdown` for all game input.
- **Audio:** create and resume the `AudioContext` on the first touch. The iPhone ring/silent switch can mute web audio, so the game must be fully playable with no sound. Never show information by sound alone.
- No vibration (not supported in iOS Safari).
- **Updates:** when a new version is waiting, show a small "Update ready — Reload" toast **on the main menu only**. Never reload during a level.
- Respect `prefers-reduced-motion`: shorter confetti, smaller jiggles, no idle sway.

---

## 11. Project structure

```
/
├─ index.html
├─ vite.config.ts              # base: '/<repo-name>/', PWA plugin
├─ PROJECT.md                  # this file
├─ HANDOFF.md                  # updated at the end of every milestone
├─ public/icons/
├─ src/
│  ├─ main.ts                  # boot + screen manager
│  ├─ config.ts                # every tunable number and name
│  ├─ core/                    # PURE logic. No DOM, no audio, no storage.
│  │  ├─ types.ts
│  │  ├─ rules.ts              # legal moves, apply, undo, win check, stuck check
│  │  ├─ rng.ts                # seeded RNG + hash
│  │  ├─ generator.ts
│  │  ├─ solver.ts
│  │  └─ economy.ts            # rewards, purchases
│  ├─ state/
│  │  ├─ save.ts               # load, save, migrate
│  │  └─ session.ts            # current level, undo stack
│  ├─ data/
│  │  ├─ phrases.ts
│  │  ├─ palettes.ts
│  │  ├─ catalog.ts
│  │  ├─ faces.ts
│  │  └─ tutorial.ts
│  ├─ view/
│  │  ├─ screens/              # menu.ts, game.ts, store.ts, settings.ts
│  │  ├─ board.ts              # bottles + pour animation
│  │  ├─ mascot/               # mascot.ts, body.ts, face.ts, cosmetics.ts
│  │  ├─ speech.ts             # bubble + typewriter
│  │  ├─ tutorialRunner.ts
│  │  ├─ celebrate.ts          # "Great Job!!" + confetti
│  │  └─ anim.ts               # tween + spring helpers
│  ├─ audio/                   # audio.ts, blips.ts, sfx.ts
│  ├─ dev/                     # debug.ts, faceTuner.ts (only with ?debug=1)
│  ├─ assets/
│  │  ├─ faces/real/           # Lukas's PNGs go here
│  │  ├─ faces/placeholder/
│  │  ├─ cosmetics/
│  │  └─ backgrounds/
│  └─ styles/
├─ tests/
└─ .github/workflows/deploy.yml
```

`config.ts` holds at least: `APP_NAME`, `PLAYER_NAME = 'Vicky'`, `MASCOT_NAME = 'Little Lukas'`, `CAPACITY`, `SEED_BASE`, the difficulty table, reward values, speech timings and animation timings.

**Debug mode (`?debug=1`):** jump to any level, add 😘, fill Little Lukas instantly, show the solver's solution, open the Face Tuner. Never visible without the flag.

---

## 12. Milestones

Build **one milestone per session**. At the start of each: read `PROJECT.md` and `HANDOFF.md`. At the end of each: run the tests, run the build, update `HANDOFF.md` (what was built, decisions made, anything unfinished, what to check on the phone), then stop.

**M0 — Scaffold and deploy**
- Vite + TS project, Vitest, PWA plugin, manifest, placeholder icons, iOS meta tags, portrait safe-area shell, Pages workflow.
- ✅ Done when: the live URL opens full-screen from the iPhone Home Screen and still loads in airplane mode.

**M1 — Rules and a playable board**
- `core/types.ts`, `core/rules.ts` with tests (pour rules, feed rules, undo, win check, stuck check).
- Game screen with SVG bottles, select / pour / illegal-move animations, Undo and Restart.
- Little Lukas is a **plain placeholder jar** in the drink colour for now; feeding works.
- Hard-code the tutorial layout from §7 as the only level (no tutorial script yet).
- ✅ Done when: that level can be played to a win on the phone, and undo works for pours and feeds.

**M2 — Endless levels and saving**
- `rng.ts`, `generator.ts`, `solver.ts`, difficulty table, level progression, background pre-generation.
- `save.ts` and `session.ts`: resume mid-level after closing the app.
- Tests: levels 2–200 all generate, are solvable, and are identical when generated twice.
- ✅ Done when: winning moves on to a new level every time, and killing the app mid-level resumes it exactly.

**M3 — Little Lukas's body**
- Replace the jar with the SVG mascot: shirt in the drink colour, belly growth (§5.2), belly button, idle breathing, feed animation, refusal shake. Placeholder face only.
- ✅ Done when: feeding him from empty to full shows smooth growth, the shirt riding up, and the belly button popping out at full.

**M4 — Face and speech**
- Face loader with fallbacks, sticker outline, expressions, mouth flap, Face Tuner.
- Speech bubble, typewriter, voice blips, mouth sync, `phrases.ts` with tokens, cooldowns.
- Triggers wired: `levelStart`, `drink`, `wrongColor`, `bottleDone`, `almostFull`, `full`.
- ✅ Done when: dropping a PNG into `faces/real/` replaces the placeholder, and he talks with blips and a flapping mouth.

**M5 — Poke, tutorial, idle**
- Poking (§5.6), `stuck`, `idle` and `sleepy` triggers, the scripted tutorial (§7) with Skip.
- ✅ Done when: a brand-new save plays the full tutorial, and poking works with and without a full belly.

**M6 — Level complete and kisses**
- Win sequence (§6.4): happy wobble, "Great Job!!", confetti, reward fly-up, Next Level.
- `economy.ts` with tests. 😘 counter on the HUD.
- ✅ Done when: finishing a level shows the full celebration and the 😘 total survives a restart of the app.

**M7 — Menu, store, settings**
- Main menu, store (three tabs, preview, buy, equip), all starter catalog items, the three extra colour sets, settings screen.
- ✅ Done when: every starter item can be bought and equipped, shows up in the game, and stays equipped after reopening.

**M8 — Polish**
- Sound effects (pour, soft glug, bottle pop, boing, win jingle; all synthesized), screen transitions, reduced motion, update toast, final icons, performance pass on the phone.
- Swap in Lukas's real face PNGs and tune each mouth line with the Face Tuner.
- ✅ Done when: a full session (menu → several levels → store → back) feels smooth on the iPhone with no visual glitches.

---

## 13. Things Lukas still needs to provide

None of these block the build; placeholders exist for all of them.

1. Face PNGs (§5.3): `neutral` and `happy` at minimum.
2. Personal lines and inside jokes for `data/phrases.ts`.
3. Final game name, and whether the mascot should be called something other than "Little Lukas".
4. Optional: personal photos to add as unlockable backgrounds.
5. Optional: his own drawings for cosmetics.

---

## 14. Non-goals

Accounts, cloud saves, sharing or leaderboards, timers, lives, move limits, ads, real-money purchases, recorded voice, burps or any gross humour, landscape mode, Android or desktop polish, hints (the solver makes them possible later, but do not build them now), hidden "?" layers, daily challenges.

---

## 15. Notes for Claude Code

- Follow the numbers and rules in this file exactly. If something is missing, choose the simplest option and record it in `HANDOFF.md`.
- `src/core/` stays pure: no DOM, no audio, no `localStorage`. The view never changes level state directly; it calls `core/rules.ts`.
- Every tunable number goes in `config.ts`. Every line he says goes in `data/phrases.ts`. Every store item goes in `data/catalog.ts`.
- Any placeholder art must be replaceable by swapping a file, with no code change.
- Test layout on iPhone Safari in standalone mode first; desktop is secondary.
- Keep to the tone rules in §1 for every line of text and every sound.
