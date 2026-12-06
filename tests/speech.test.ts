import { describe, expect, it } from 'vitest';
import { blipFrequency, isBlipChar } from '../src/audio/blips';
import { BLIP, PLAYER_NAME, SPEECH, SPEECH_TRIGGERS } from '../src/config';
import { PALETTES } from '../src/data/palettes';
import { PHRASES, type Trigger } from '../src/data/phrases';
import { fillTokens, maySpeak, pickLine, typeSchedule } from '../src/view/speech';

describe('phrases (§5.5)', () => {
  it('fills {name} and {color}', () => {
    expect(fillTokens("Hi {name}! I'm thirsty for {color}!", { name: 'Vicky', color: 'Lime' })).toBe(
      "Hi Vicky! I'm thirsty for Lime!",
    );
  });

  it('every line fits in 60 characters with the longest names', () => {
    const longest = PALETTES.flatMap((p) => p.colors).reduce((a, c) => (c.name.length > a.length ? c.name : a), '');
    for (const [trigger, lines] of Object.entries(PHRASES)) {
      expect(lines.length, trigger).toBeGreaterThan(0);
      for (const l of lines) {
        expect(fillTokens(l, { name: PLAYER_NAME, color: longest }).length, l).toBeLessThanOrEqual(
          SPEECH.maxChars,
        );
      }
    }
  });

  it('has the §5.5 chances and faces for the M4 triggers', () => {
    const t = SPEECH_TRIGGERS;
    expect([t.levelStart.chance, t.drink.chance, t.wrongColor.chance]).toEqual([1, 0.4, 1]);
    expect([t.bottleDone.chance, t.almostFull.chance, t.full.chance]).toEqual([0.35, 1, 1]);
    expect(t.wrongColor.face).toBe('yuck');
    expect(t.full.face).toBe('excited');
    expect(Object.keys(t).sort()).toEqual(Object.keys(PHRASES).sort());
    const idle: Trigger[] = ['idle', 'sleepy'];
    for (const k of Object.keys(t) as Trigger[]) {
      expect(t[k].priority).toBe(idle.includes(k) ? 'idle' : 'event');
    }
  });

  it('picks a line and avoids repeating the last one', () => {
    const lines = ['a', 'b', 'c'];
    expect(pickLine(lines, 0)).toBe('a');
    expect(pickLine(lines, 0.999)).toBe('c');
    for (const r of [0, 0.4, 0.9]) expect(pickLine(lines, r, 'a')).not.toBe('a');
    expect(pickLine(['only'], 0.5, 'only')).toBe('only');
  });
});

describe('typewriter (§5.5)', () => {
  it('types 28 characters per second with a 200 ms pause after . , ! ?', () => {
    const { steps, total } = typeSchedule('Hi, yo!');
    const per = 1000 / 28;
    expect(steps.map((s) => s.count)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(steps[1].at).toBe(Math.round(per));
    // after the comma: 3 characters + one pause
    expect(steps[3].at).toBe(Math.round(3 * per + 200));
    expect(total).toBe(Math.round(7 * per + 400));
  });

  it('only letters blip (not spaces, digits or punctuation)', () => {
    const { steps } = typeSchedule("I'm 2 cute!");
    expect(steps.filter((s) => s.letter).length).toBe(6);
    expect(isBlipChar('a')).toBe(true);
    expect(isBlipChar('é')).toBe(true);
    for (const c of [' ', '7', '!', "'", '.']) expect(isBlipChar(c)).toBe(false);
  });
});

describe('voice blips (§5.5)', () => {
  it('picks the semitone from charCode % 8, around 440 Hz, ±3%', () => {
    // 'h' = 104, 104 % 8 = 0 → 440 Hz
    expect(blipFrequency('h', 0.5)).toBeCloseTo(440);
    // 'i' = 105 → +2 semitones
    expect(blipFrequency('i', 0.5)).toBeCloseTo(440 * Math.pow(2, 2 / 12));
    // 'o' = 111 → 111 % 8 = 7 → +12 semitones
    expect(blipFrequency('o', 0.5)).toBeCloseTo(880);
    expect(blipFrequency('h', 0)).toBeCloseTo(440 * 0.97);
    expect(blipFrequency('h', 1)).toBeCloseTo(440 * 1.03);
    expect(BLIP).toMatchObject({ durationMs: 55, attackMs: 5, gain: 0.12 });
  });
});

describe('who may speak (§5.5)', () => {
  it('keeps 6 s between non-tutorial lines', () => {
    expect(maySpeak('event', 10_000, -Infinity, null)).toBe(true);
    expect(maySpeak('event', 10_000, 5_000, null)).toBe(false);
    expect(maySpeak('event', 11_000, 5_000, null)).toBe(true);
    expect(maySpeak('idle', 11_000, 5_000, null)).toBe(true);
  });

  it('tutorial > event > idle', () => {
    expect(maySpeak('tutorial', 0, 0, 'event')).toBe(true);
    expect(maySpeak('event', 20_000, 0, 'tutorial')).toBe(false);
    expect(maySpeak('idle', 20_000, 0, 'event')).toBe(false);
    expect(maySpeak('event', 20_000, 0, 'idle')).toBe(true);
    // pokeSpam / stuck skip the cooldown, but not the priority.
    expect(maySpeak('event', 10_000, 5_000, null, true)).toBe(true);
    expect(maySpeak('event', 10_000, 5_000, 'tutorial', true)).toBe(false);
  });
});
