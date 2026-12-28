import { z } from "zod";
import {
  asPlayerId,
  asRoomId,
  asItemId,
  asShellId,
} from "@buckshot/types";
import type { ItemId, PlayerId, RoomId, ShellId } from "@buckshot/types";

export const PlayerIdSchema: z.ZodType<PlayerId> = z.string().min(1).transform(asPlayerId);
export const RoomIdSchema: z.ZodType<RoomId> = z.string().min(1).transform(asRoomId);
export const ItemIdSchema: z.ZodType<ItemId> = z.string().min(1).transform(asItemId);
export const ShellIdSchema: z.ZodType<ShellId> = z.string().min(1).transform(asShellId);
