// Every tunable number and name lives here (PROJECT.md §11).
import type { LevelDef } from './core/types';
import type { Expression } from './data/faces';
import type { Trigger } from './data/phrases';

export const APP_NAME = 'Drank';
export const PLAYER_NAME = 'Vicky';
export const MASCOT_NAME = 'Little Lukas';

/** Shown in Settings so Lukas can tell which build a phone has. */
export const APP_VERSION = '1.0.0';

/** Units a bottle holds (§3.1). */
export const CAPACITY = 4;

/** The free default water colour set (§8.2); the equipped one is in the save. See data/palettes.ts. */
export const DEFAULT_COLOR_SET = 'classic';

/**
 * Level 1: the fixed tutorial layout (§7), bottom → top.
 * A = Strawberry (0), B = Lemon (2), D = Blueberry (5, the drink colour).
 */
const A = 0;
const B = 2;
const D = 5;
export const TUTORIAL_LEVEL: LevelDef = {
  level: 1,
  bottles: [[A, D, B, B], [B, A, D, D], [A, B, D, A], [], []],
  drinkColor: D,
  drinkUnits: 4,
};

/** Seed for every generated level: level n's layout depends only on n and this (§4.2). */
export const SEED_BASE = 0x5d1a5017;

/** Number of colour slots in every palette (§8.2). */
export const PALETTE_SIZE = 10;

export interface DifficultyRow {
  /** First level this row applies to (it runs until the next row's minLevel). */
  minLevel: number;
  sortColours: number;
  /** 4 or 8. */
  drinkUnits: number;
  emptyBottles: number;
}

/**
 * Difficulty table (§4.1). Level 1 is the fixed tutorial layout and does not use its row.
 * Total bottles = sortColours + drinkUnits / 4 + emptyBottles (never more than 12).
 */
export const DIFFICULTY: readonly DifficultyRow[] = [
  { minLevel: 1, sortColours: 2, drinkUnits: 4, emptyBottles: 2 }, //  5 bottles (tutorial)
  { minLevel: 2, sortColours: 3, drinkUnits: 4, emptyBottles: 2 }, //  6
  { minLevel: 6, sortColours: 4, drinkUnits: 4, emptyBottles: 2 }, //  7
  { minLevel: 16, sortColours: 5, drinkUnits: 4, emptyBottles: 2 }, //  8
  { minLevel: 31, sortColours: 6, drinkUnits: 8, emptyBottles: 2 }, // 10
  { minLevel: 51, sortColours: 7, drinkUnits: 8, emptyBottles: 2 }, // 11
  { minLevel: 81, sortColours: 8, drinkUnits: 8, emptyBottles: 2 }, // 12
];

/** Generator (§4.2): attempts per row before dropping one sort colour. */
export const GEN_MAX_ATTEMPTS = 50;

/** Solver budget per attempt (§4.3). Over budget counts as unsolvable. */
export const SOLVER_MAX_STATES = 150_000;
export const SOLVER_MAX_MS = 250;

/** Delay before the next level is generated in the background (§4.2). */
export const PREGEN_DELAY_MS = 500;

/** Save (§9). */
export const SAVE_KEY = 'sipsort.save';
export const SAVE_DEBOUNCE_MS = 200;
export const DEFAULT_BACKGROUND = 'bg-sky';

/** Layout (§6.2). */
export const LAYOUT = {
  /** Most bottles in one row; more than this splits into two rows (top row gets the extra one). */
  maxPerRow: 6,
  /** Largest bottle width in CSS px. */
  maxBottleWidth: 76,
  /**
   * Game screen split (M8): the board takes the height its bottles need (as big as the width
   * allows, but at most boardMaxShare of the space), Little Lukas gets the rest, up to
   * mascotMaxPx; anything left over goes round the bottles. His box keeps headroom for a
   * full belly and a tall hat, so he stands at its bottom, right above the bottles.
   */
  boardMaxShare: 0.6,
  mascotMaxPx: 330,
  /** Share of the spare height that goes above Little Lukas (the rest goes round the bottles). */
  spareAbove: 0.5,
  /** During the tutorial its wide bubble sits between him and the bottles: keep this much room. */
  tutorialRoomPx: 64,
};

/** Animation timings in ms, and sizes (§6.3). */
export const ANIM = {
  selectLiftPx: 18,
  selectMs: 100,
  /** Pour ≈ 450 ms: move beside target + tilt, stream, return. */
  pourMoveMs: 150,
  pourStreamMs: 170,
  pourReturnMs: 130,
  pourTiltDeg: 60,
  /** Feed ≈ 650 ms: arc to his mouth + tilt, stream, return. */
  feedMoveMs: 220,
  feedStreamMs: 250,
  feedReturnMs: 180,
  feedTiltDeg: 70,
  /** Bottle complete: cap drops on + sparkle. */
  completeMs: 300,
  /** Illegal move: target shakes. */
  shakeMs: 200,
  /** Little Lukas refuses the wrong colour: small head shake. */
  refuseMs: 450,
  /** How long the yuck face stays after a refusal starts. */
  yuckMs: 900,
  /** Screen change (menu ↔ game ↔ store ↔ settings): the new screen fades and rises in. */
  screenMs: 280,
  screenRisePx: 14,
  /** With prefers-reduced-motion: a plain, quicker fade. */
  screenReducedMs: 160,
};

/**
 * Little Lukas's body (§5.1, §5.2). Sizes are in the mascot's 300 × 300 viewBox.
 * Pairs are [at bellyT 0, at bellyT 1].
 */
export const MASCOT = {
  viewBox: 300,
  centerX: 150,
  /** Bottom of the body at bellyT 0. */
  bodyBottom: 280,
  /** When full he sits this much lower (§5.2 "Feet"). */
  sitLowerPx: 6,
  /** The ground shadow's y. */
  groundY: 292,
  bodyW: [110, 190],
  bodyH: [100, 170],
  /** Arm angle out from the body, degrees. */
  armDeg: [20, 60],
  armLen: 38,
  /** Shoulders sit this far down the body (fraction of its height). */
  shoulderAt: 0.34,
  /** Feet centres, distance from the middle: together → slightly apart. */
  footOffset: [13, 30],
  /** The shirt hem starts riding up at this bellyT... */
  hemStart: 0.5,
  /** ...and at bellyT 1 shows this fraction of the belly (measured at the middle). */
  hemShowAtFull: 0.3,
  /** How much higher the hem is at the sides than in the middle (fraction of body height). */
  hemCurve: 0.12,
  /** Belly button height above the body's bottom (fraction of body height). */
  buttonAt: 0.1,
  /** From here the innie becomes an outie (§5.2). */
  outieFrom: 0.85,
  outieR: [5, 8],
  blushOpacity: [0.4, 0.8],
  /** Head radius. The head is about 45% of his height (measured at bellyT 0.5). */
  headR: 50,
  /** How far the head overlaps the top of the body. */
  headOverlap: 20,
  /** Belly spring when he drinks: underdamped, so it overshoots a little. */
  spring: { stiffness: 120, damping: 12 },
  /** Idle breathing: scaleY 1.00 → 1.02, 3 s loop (§5.1). */
  breathMs: 3000,
  breathScale: 0.02,
  /** Tiny head bob, px. */
  headBobPx: 1.5,
  /** Gentle sway while full (off with reduced motion). */
  swayDeg: 2.5,
  swayMs: 3600,
  /** Belly button "boing" when he becomes full. */
  boingMs: 600,
  boingAmp: 1.1,
  /** Refusal head shake amplitude, degrees. */
  refuseDeg: 10,
  /** While only breathing (nothing else moving), draw a frame at most this often (~30 fps). */
  calmFrameMs: 30,
} as const;

/** Photo face look (§5.1). Sizes in the mascot's viewBox units unless noted. */
export const FACE_LOOK = {
  /** White "sticker" outline around the head, baked once per face at load. */
  outline: 6,
  /** Soft drop shadow under the sticker. */
  shadowBlur: 5,
  shadowY: 3,
  shadowColor: 'rgba(58, 46, 63, 0.28)',
  /** Mouth interior colours (behind the flap). */
  mouthColor: '#5E1A2A',
  tongueColor: '#E07A8A',
  /** Cheek blush colour; its opacity follows bellyT (§5.2). */
  blushColor: '#FF6FA0',
};

/** Speech (§5.5). */
export const SPEECH = {
  /** Typewriter speed, characters per second. */
  cps: 28,
  /** Extra pause after . , ! ? */
  punctuationPauseMs: 200,
  /** The bubble stays this long after the text finishes, then fades. */
  holdMs: 1800,
  fadeMs: 250,
  /** At least this long between non-tutorial lines (measured from the start of the last one). */
  cooldownMs: 6000,
  maxChars: 60,
  /**
   * Tutorial lines (§7) are allowed to be longer than 60 characters (the spec's own lines
   * are up to 64) and are shown in a wide bubble under Little Lukas instead of beside his head.
   */
  tutorialMaxChars: 80,
  /** Widest the tutorial bubble gets (CSS px). */
  tutorialBubbleMaxPx: 380,
  /** How far the tutorial bubble's top sits above the bottom of the mascot zone (CSS px). */
  tutorialBubbleRisePx: 14,
  /** Narrowest the bubble gets (CSS px). */
  minBubblePx: 140,
  /** Mouth sync: mouthOpen jumps to 1 on each letter and eases back to 0 over this long. */
  flapCloseMs: 70,
  /** levelStart is said this long after the level appears. */
  levelStartDelayMs: 600,
  /** almostFull fires when the fill first reaches this. */
  almostFullAt: 0.75,
};

/** Poking his belly (§5.6). */
export const POKE = {
  /** The squash at the moment of the poke (at empty; bigger when fuller, see ampFull). */
  squashX: 1.08,
  squashY: 0.94,
  /** Jiggle size multiplier at full (1 at empty): the fuller, the bigger... */
  ampFull: 1.5,
  /** ...and the slower: how long the jiggle lasts, [at empty, at full]. */
  jiggleMs: [550, 950],
  /** Wobbles in one jiggle. */
  jiggleCycles: 2.5,
  /** With prefers-reduced-motion the jiggle is this much smaller (§10). */
  reducedMotionScale: 0.5,
  /** Face: surprised for 600 ms, then giggle for 1 s. */
  surprisedMs: 600,
  giggleMs: 1000,
  /** pokeSpam: this many pokes within this long. */
  spamCount: 5,
  spamWindowMs: 3000,
};

/** The soft "boing" when he is poked: higher when empty, lower when full (§5.6). */
export const BOING = {
  /** Main pitch [at empty, at full], Hz. It starts a little lower, springs up, then droops. */
  hz: [620, 300],
  durationMs: [320, 460],
  attackMs: 12,
  gain: 0.14,
  /** Wobble (vibrato) rate and depth (fraction of the pitch). */
  wobbleHz: 14,
  wobbleDepth: 0.05,
};

/**
 * Sound effects (§12 M8), all synthesized in src/audio/sfx.ts. Soft and cute: nothing loud,
 * nothing bodily (§1). Gains are peak values before the shared compressor.
 */
export const SFX = {
  /** Pour: a soft filtered-noise "trickle" whose pitch rises as the target fills, plus bubbles. */
  pour: {
    gain: 0.07,
    /** Band-pass centre sweeps from..to (Hz) over the stream. */
    sweepHz: [700, 1500],
    q: 1.1,
    /** Little rising bubbles on top, one per unit poured (Hz at the first one). */
    bubbleHz: 520,
    bubbleGain: 0.05,
  },
  /** Glug when he drinks: rounded "bloop" bubbles (sine chirping up), one per unit, max 3. */
  glug: {
    gain: 0.13,
    hz: [210, 360],
    bloopMs: 110,
    gapMs: 95,
    maxBloops: 3,
  },
  /** Bottle complete: a light "pop" plus two tiny chime notes. */
  pop: {
    gain: 0.16,
    hz: [1100, 380],
    ms: 90,
    chimeHz: [1568, 2093],
    chimeGain: 0.05,
    chimeMs: 260,
  },
  /** Win jingle: a bright little arpeggio and a held chord (MIDI notes, start ms, length ms). */
  win: {
    gain: 0.085,
    notes: [
      [72, 0, 160],
      [76, 120, 160],
      [79, 240, 160],
      [84, 360, 520],
      [76, 360, 520],
      [79, 360, 520],
    ] as ReadonlyArray<readonly [number, number, number]>,
  },
};

/** Kisses earned at level completion (§8.1). The only way to earn them. */
export const REWARDS = {
  levelComplete: 10,
  /** Extra on every level that is a multiple of this... */
  bonusEvery: 10,
  /** ...worth this much. */
  bonusLevel: 20,
  /** Extra the first time the tutorial (level 1) is finished. */
  firstTutorial: 25,
};

/** Level complete (§6.4). Times in ms from the winning move. */
export const CELEBRATE = {
  /** Input is locked straight away; the celebration starts after this. */
  startDelayMs: 300,
  /** Confetti runs this long (§6.4), shorter with prefers-reduced-motion (§10). */
  confettiMs: 2500,
  confettiReducedMs: 900,
  /** Happy wobble: belly sways side to side with two small bounces. */
  wobbleMs: 1400,
  wobbleDeg: 6,
  wobbleBouncePx: 9,
  /** "+10 😘" chips: first one appears this long after the banner, then one every staggerMs. */
  rewardDelayMs: 700,
  rewardStaggerMs: 450,
  /** Each chip flies to the 😘 counter in this long; the counter then counts up. */
  rewardFlyMs: 650,
  countUpMs: 450,
  /** Next Level / Menu appear this long after the last chip lands. */
  buttonsDelayMs: 250,
  /** How long the excited face is held. */
  excitedMs: 3500,
};

/** Idle lines (§5.5): once per level each. */
export const IDLE = {
  idleMs: 30_000,
  sleepyMs: 90_000,
  /** How often the idle clock is checked. */
  checkMs: 1000,
};

/** Tutorial (§7). */
export const TUTORIAL = {
  /** The first step starts this long after the level appears (lets the faces load). */
  startDelayMs: 700,
};

/** Voice blips (§5.5): one per letter. */
export const BLIP = {
  durationMs: 55,
  attackMs: 5,
  gain: 0.12,
  baseHz: 440,
  /** charCode % 8 picks the semitone step. */
  semitones: [0, 2, 4, 5, 7, 9, 11, 12],
  /** ± random detune, as a fraction. */
  jitter: 0.03,
};

/**
 * Speech triggers (§5.5 table): chance (0..1), the face shown while he says it, and the
 * priority ('event' lines replace idle ones; tutorial lines beat both). The lines
 * themselves are in data/phrases.ts. M4 wires levelStart, drink, wrongColor, bottleDone,
 * almostFull and full; the rest come with their screens (M5–M7).
 * Special cases kept by the callers: poke is 100% until his first poke line of the level;
 * idle and sleepy fire once per level; pokeSpam and stuck skip the 6 s cooldown.
 */
export const SPEECH_TRIGGERS: Record<
  Trigger,
  { chance: number; face: Expression; priority: 'event' | 'idle' }
> = {
  menuGreet: { chance: 1, face: 'happy', priority: 'event' },
  levelStart: { chance: 1, face: 'happy', priority: 'event' },
  drink: { chance: 0.4, face: 'happy', priority: 'event' },
  wrongColor: { chance: 1, face: 'yuck', priority: 'event' },
  bottleDone: { chance: 0.35, face: 'happy', priority: 'event' },
  almostFull: { chance: 1, face: 'happy', priority: 'event' },
  full: { chance: 1, face: 'excited', priority: 'event' },
  stuck: { chance: 1, face: 'worried', priority: 'event' },
  idle: { chance: 1, face: 'neutral', priority: 'idle' },
  sleepy: { chance: 1, face: 'sleepy', priority: 'idle' },
  poke: { chance: 0.6, face: 'giggle', priority: 'event' },
  pokeFull: { chance: 0.6, face: 'giggle', priority: 'event' },
  pokeSpam: { chance: 1, face: 'giggle', priority: 'event' },
  win: { chance: 1, face: 'excited', priority: 'event' },
  storeOpen: { chance: 1, face: 'happy', priority: 'event' },
  storeBuy: { chance: 1, face: 'excited', priority: 'event' },
  storeBroke: { chance: 1, face: 'worried', priority: 'event' },
};
