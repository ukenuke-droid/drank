import { describe, expect, it } from 'vitest';
import { APP_NAME, MASCOT_NAME, PLAYER_NAME } from '../src/config';

describe('config', () => {
  it('has the names from PROJECT.md', () => {
    expect(APP_NAME).toBe('Drank');
    expect(PLAYER_NAME).toBe('Vicky');
    expect(MASCOT_NAME).toBe('Little Lukas');
  });
});
