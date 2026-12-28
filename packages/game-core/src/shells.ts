import type { RngState, Shell, ShellType } from '@buckshot/types';
import { asShellId } from '@buckshot/types';
import { nextRandom } from './rng';

export interface LoadShellsResult {
  shells: Shell[];
  rngState: RngState;
}

export function computeShellCounts(
  total: number,
  liveRatio: number,
): { live: number; blank: number } {
  const shellCount = Math.max(0, Math.floor(total));
  if (shellCount === 0) return { live: 0, blank: 0 };
  if (liveRatio <= 0) return { live: 0, blank: shellCount };
  if (liveRatio >= 1) return { live: shellCount, blank: 0 };
  const live = Math.max(1, Math.min(shellCount - 1, Math.round(shellCount * liveRatio)));
  return { live, blank: shellCount - live };
}

export function loadShells(
  config: { shellsPerRound: number; liveRatio: number },
  rngState: RngState,
  roundNumber: number,
): LoadShellsResult {
  const counts = computeShellCounts(config.shellsPerRound, config.liveRatio);
  const types: ShellType[] = [
    ...Array<ShellType>(counts.live).fill('live'),
    ...Array<ShellType>(counts.blank).fill('blank'),
  ];

  let state = rngState;
  for (let i = types.length - 1; i > 0; i--) {
    const next = nextRandom(state);
    state = next.state;
    const j = Math.floor(next.value * (i + 1));
    const current = types[i]!;
    types[i] = types[j]!;
    types[j] = current;
  }

  const shells = types.map((type, index): Shell => ({
    id: asShellId(`r${roundNumber}-${index}`),
    type,
  }));
  return { shells, rngState: state };
}

export function countShellTypes(shells: readonly Shell[]): { live: number; blank: number } {
  let live = 0;
  let blank = 0;
  for (const shell of shells) {
    if (shell.type === 'live') live++;
    else blank++;
  }
  return { live, blank };
}
