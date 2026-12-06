import { describe, expect, it } from 'vitest';
import { PLAYER_NAME, SPEECH, TUTORIAL_LEVEL } from '../src/config';
import { canFeed, canPour, canSelect, feed, initialState, pour } from '../src/core/rules';
import { TUTORIAL_STEPS } from '../src/data/tutorial';
import { allowedSelector } from '../src/view/tutorialRunner';
import { clipLine, fillTokens } from '../src/view/speech';

describe('tutorial script (§7)', () => {
  it('has the 8 steps with the spec lines', () => {
    expect(TUTORIAL_STEPS.map((s) => s.text)).toEqual([
      "Hi {name}! I'm SO thirsty. Let me show you how this works.",
      'Tap a bottle to pick it up.',
      'Now tap another bottle to pour.',
      'Colours can only go on the same colour, or into an empty bottle.',
      "See my shirt? That's the colour I drink! Pick up this bottle...",
      '...and tap me!',
      'Yum! Fill me all the way up and sort the rest to win.',
      'Psst... you can poke my tummy too.',
    ]);
    expect(TUTORIAL_STEPS.map((s) => s.wait)).toEqual([
      { kind: 'tap' },
      { kind: 'select', bottle: 0 },
      { kind: 'pour', bottle: 3 },
      { kind: 'tap' },
      { kind: 'select', bottle: 1 },
      { kind: 'feed' },
      { kind: 'tap' },
      { kind: 'tap' },
    ]);
  });

  it('every line fits the tutorial bubble and is never cut', () => {
    for (const s of TUTORIAL_STEPS) {
      const line = fillTokens(s.text, { name: PLAYER_NAME, color: 'x' });
      expect(line.length).toBeLessThanOrEqual(SPEECH.tutorialMaxChars);
      expect(clipLine(line, 'tutorial')).toBe(line);
    }
    // Normal lines are still cut at 60.
    expect(clipLine('x'.repeat(70), 'event')).toHaveLength(SPEECH.maxChars);
  });

  it('the scripted moves work on the fixed level-1 layout', () => {
    const def = TUTORIAL_LEVEL;
    let st = initialState(def);
    expect(canSelect(st, def, 0)).toBe(true);
    expect(canPour(st, def, 0, 3)).toBe(true);
    st = pour(st, def, 0, 3)!.state;
    expect(canSelect(st, def, 1)).toBe(true);
    expect(canFeed(st, def, 1)).toBe(true);
    st = feed(st, def, 1)!.state;
    expect(st.drunk).toBe(2);
  });

  it('only the highlighted thing accepts taps', () => {
    expect(allowedSelector(TUTORIAL_STEPS[0])).toBeNull();
    expect(allowedSelector(TUTORIAL_STEPS[1])).toBe('[data-bottle="0"]');
    expect(allowedSelector(TUTORIAL_STEPS[2])).toBe('[data-bottle="3"]');
    expect(allowedSelector(TUTORIAL_STEPS[5])).toBe('[data-mascot]');
  });
});
