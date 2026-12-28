import type { RngState } from '@buckshot/types';

/** Mulberry32 PRNG with a serializable 32-bit state. */
export function nextRandom(state: RngState): { value: number; state: RngState } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: nextState };
}

export function nextInt(
  state: RngState,
  min: number,
  max: number,
): { value: number; state: RngState } {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return { value: min, state };
  }
  const lower = Math.ceil(min);
  const upper = Math.floor(max);
  if (upper < lower) return { value: lower, state };
  const { value, state: nextState } = nextRandom(state);
  return { value: lower + Math.floor(value * (upper - lower + 1)), state: nextState };
}

export function createRng(seed: number): RngState {
  const state = seed | 0;
  return state === 0 ? 1 : state;
}
