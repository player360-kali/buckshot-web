import type { Item, ItemType, Player, RoomConfig, RngState } from '@buckshot/types';
import { asItemId } from '@buckshot/types';
import { nextInt, nextRandom } from './rng';

const ALL_ITEM_TYPES: readonly ItemType[] = [
  'beer',
  'magnifying_glass',
  'cigarettes',
  'hand_saw',
  'handcuffs',
  'inverter',
  'burner_phone',
  'expired_medicine',
  'adrenaline',
  'remote',
  'jammer',
];

export function getItemsCountForRound(
  config: RoomConfig,
  roundNumber: number,
): { count: number; isRandom: boolean } {
  const setting = config.itemsPerRound;
  if (setting === 'random') return { count: 0, isRandom: true };
  if (typeof setting === 'number') return { count: setting, isRandom: false };
  return { count: setting[roundNumber - 1] ?? 0, isRandom: false };
}

export interface DistributeItemsResult {
  players: Player[];
  rngState: RngState;
}

export function distributeItems(
  config: RoomConfig,
  players: Player[],
  rngState: RngState,
  roundNumber: number,
): DistributeItemsResult {
  if (roundNumber < 2) return { players, rngState };
  const setting = getItemsCountForRound(config, roundNumber);
  let state = rngState;
  const nextPlayers = players.map((player, playerIndex): Player => {
    if (player.hp <= 0) return player;
    let requestedCount = setting.count;
    if (setting.isRandom) {
      const count = nextInt(state, 0, config.maxItemsPerPlayer);
      requestedCount = count.value;
      state = count.state;
    }
    const openSlots = Math.max(0, config.maxItemsPerPlayer - player.inventory.length);
    const grantCount = Math.min(Math.max(0, Math.floor(requestedCount)), openSlots);
    const addedItems: Item[] = [];
    for (let itemIndex = 0; itemIndex < grantCount; itemIndex++) {
      const roll = nextRandom(state);
      state = roll.state;
      const itemType = ALL_ITEM_TYPES[Math.floor(roll.value * ALL_ITEM_TYPES.length)]!;
      addedItems.push({
        id: asItemId(`i${roundNumber}-${playerIndex}-${itemIndex}`),
        type: itemType,
      });
    }
    return { ...player, inventory: [...player.inventory, ...addedItems] };
  });
  return { players: nextPlayers, rngState: state };
}
