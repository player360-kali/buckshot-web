import type { RoomConfig } from "@buckshot/types";
import { DEFAULT_ROOM_CONFIG_VALUES } from "@buckshot/types";

/**
 * Default lobby settings. PIN generated per room.
 * Values derived from DEFAULT_GAME_CONFIG — single source of truth.
 */
export const DEFAULT_ROOM_CONFIG: Omit<RoomConfig, "pin"> =
  DEFAULT_ROOM_CONFIG_VALUES;
