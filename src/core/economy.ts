// Kisses (😘): rewards at level completion (§8.1) and the purchase helpers the store needs (§8.4).
// Pure: no DOM, no storage. The caller applies the result to the save.
import { REWARDS } from '../config';

export interface RewardPart {
  kind: 'level' | 'tenth' | 'tutorial';
  amount: number;
}

export interface Reward {
  parts: RewardPart[];
  total: number;
}

/**
 * Kisses for finishing `level`. `firstTutorial` = this win finishes level 1 on a save that
 * hasn't finished the tutorial before (replays give it again only if the caller says so).
 */
export function levelReward(level: number, firstTutorial = false): Reward {
  const parts: RewardPart[] = [{ kind: 'level', amount: REWARDS.levelComplete }];
  if (level > 0 && level % REWARDS.bonusEvery === 0) {
    parts.push({ kind: 'tenth', amount: REWARDS.bonusLevel });
  }
  if (firstTutorial) parts.push({ kind: 'tutorial', amount: REWARDS.firstTutorial });
  return { parts, total: parts.reduce((s, p) => s + p.amount, 0) };
}

export interface Buyable {
  id: string;
  /** 0 = free. */
  price: number;
}

export function isOwned(owned: readonly string[], id: string): boolean {
  return owned.includes(id);
}

export function canAfford(kisses: number, price: number): boolean {
  return price >= 0 && kisses >= price;
}

export type PurchaseResult =
  | { ok: true; kisses: number; owned: string[] }
  | { ok: false; reason: 'owned' | 'broke' };

/** Buy an item: takes its price and adds its id to `owned`. Never goes below 0 😘. */
export function purchase(kisses: number, owned: readonly string[], item: Buyable): PurchaseResult {
  if (isOwned(owned, item.id)) return { ok: false, reason: 'owned' };
  if (!canAfford(kisses, item.price)) return { ok: false, reason: 'broke' };
  return { ok: true, kisses: kisses - item.price, owned: [...owned, item.id] };
}
