// The scripted tutorial on level 1 (§7). Lukas can change the wording here.
// Lines may use {name}. They may be up to SPEECH.tutorialMaxChars (80) long: tutorial lines
// get a wide bubble under Little Lukas. Bottles are counted from 0 (bottle 1 in §7 = 0).
// view/tutorialRunner.ts plays these steps; it works on the fixed TUTORIAL_LEVEL layout.
import type { Expression } from './faces';

export type TutorialWait =
  /** Any tap moves on (the first tap while he is still typing shows the whole line). */
  | { kind: 'tap' }
  /** Pick up this bottle (it is highlighted). */
  | { kind: 'select'; bottle: number }
  /** Pour the selected bottle into this one (it is highlighted). */
  | { kind: 'pour'; bottle: number }
  /** Feed him the selected bottle (he is highlighted). */
  | { kind: 'feed' };

export interface TutorialStep {
  text: string;
  face: Expression;
  wait: TutorialWait;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    text: "Hi {name}! I'm SO thirsty. Let me show you how this works.",
    face: 'happy',
    wait: { kind: 'tap' },
  },
  { text: 'Tap a bottle to pick it up.', face: 'happy', wait: { kind: 'select', bottle: 0 } },
  { text: 'Now tap another bottle to pour.', face: 'happy', wait: { kind: 'pour', bottle: 3 } },
  {
    text: 'Colours can only go on the same colour, or into an empty bottle.',
    face: 'neutral',
    wait: { kind: 'tap' },
  },
  {
    text: "See my shirt? That's the colour I drink! Pick up this bottle...",
    face: 'happy',
    wait: { kind: 'select', bottle: 1 },
  },
  { text: '...and tap me!', face: 'excited', wait: { kind: 'feed' } },
  {
    text: 'Yum! Fill me all the way up and sort the rest to win.',
    face: 'happy',
    wait: { kind: 'tap' },
  },
  { text: 'Psst... you can poke my tummy too.', face: 'giggle', wait: { kind: 'tap' } },
];
