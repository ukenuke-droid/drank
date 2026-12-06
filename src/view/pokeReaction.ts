// Poking his belly (§5.6), shared by the game, the main menu and the store: squash + jiggle,
// surprised → giggle, a boing and maybe a line.
import { playBoing } from '../audio/sfx';
import type { Mascot } from './mascot/mascot';
import { PokeTracker } from './poke';
import type { Speech, Tokens } from './speech';

export interface PokeDeps {
  mascot: Mascot;
  speech: Speech;
  tokens: Tokens;
  /** 0..1, how full he is right now. */
  fill(): number;
  sfx(): boolean;
  /** Count it (stats.pokes) and save. */
  onPoke(): void;
}

/** Returns the poke handler (one tracker per screen). */
export function createPoker(d: PokeDeps): () => void {
  const pokes = new PokeTracker();
  return () => {
    const fill = d.fill();
    d.mascot.poke();
    if (d.sfx()) playBoing(fill);
    d.onPoke();
    const line = pokes.poke(performance.now(), fill >= 1);
    const said = d.speech.trigger(line.trigger, d.tokens, {
      chance: line.chance,
      ignoreCooldown: line.ignoreCooldown,
      face: false, // the poke runs its own faces
    });
    if (said) pokes.said(line.trigger);
  };
}
