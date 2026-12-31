import type {
  Item,
  ItemType,
  Player,
  RoomConfig,
  RngState,
} from "@buckshot/types";
import { asItemId } from "@buckshot/types";
import { nextInt, nextRandom } from "./rng";

const ALL_ITEM_TYPES: readonly ItemType[] = [
  "beer",
  "magnifying_glass",
  "cigarettes",
  "hand_saw",
  "inverter",
  "burner_phone",
  "adrenaline",
  "remote",
  "jammer",
];

export function getItemsCountForRound(
  config: RoomConfig,
  roundNumber: number,
): { count: number; isRandom: boolean } {
  const setting = config.itemsPerRound;
  if (setting === "random") return { count: 0, isRandom: true };
  if (typeof setting === "number") return { count: setting, isRandom: false };
  return { count: setting[roundNumber - 1] ?? 0, isRandom: false };
}

export interface DistributeItemsResult {
  players: Player[];
  rngState: RngState;
}

function addItemToInventory(
  inventory: readonly (Item | null)[],
  item: Item,
  maxItemsPerPlayer: number,
): (Item | null)[] {
  const next = [...inventory];
  const emptySlot = next.findIndex(
    (entry, index) => index < maxItemsPerPlayer && entry === null,
  );
  if (emptySlot >= 0) {
    next[emptySlot] = item;
  } else if (next.length < maxItemsPerPlayer) {
    next.push(item);
  }
  return next;
}

export function distributeItems(
  config: RoomConfig,
  players: Player[],
  rngState: RngState,
  roundNumber: number,
): DistributeItemsResult {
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
    const emptySlots = player.inventory
      .slice(0, config.maxItemsPerPlayer)
      .filter((item) => item === null).length;
    const appendSlots = Math.max(
      0,
      config.maxItemsPerPlayer - player.inventory.length,
    );
    const openSlots = emptySlots + appendSlots;
    const grantCount = Math.min(
      Math.max(0, Math.floor(requestedCount)),
      openSlots,
    );
    let inventory = player.inventory;
    for (let itemIndex = 0; itemIndex < grantCount; itemIndex++) {
      const roll = nextRandom(state);
      state = roll.state;
      const itemType =
        ALL_ITEM_TYPES[Math.floor(roll.value * ALL_ITEM_TYPES.length)]!;
      inventory = addItemToInventory(
        inventory,
        {
          id: asItemId(`i${roundNumber}-${playerIndex}-${itemIndex}`),
          type: itemType,
        },
        config.maxItemsPerPlayer,
      );
    }
    return { ...player, inventory };
  });
  return { players: nextPlayers, rngState: state };
}
