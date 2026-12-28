declare const brand: unique symbol;
type Brand<T, B> = T & { readonly [brand]: B };

export type PlayerId = Brand<string, "PlayerId">;
export type RoomId = Brand<string, "RoomId">;
export type ItemId = Brand<string, "ItemId">;
export type ShellId = Brand<string, "ShellId">;

// Runtime helper (schemas'da ishlatiladi)
export const asPlayerId = (v: string) => v as PlayerId;
export const asRoomId = (v: string) => v as RoomId;
export const asItemId = (v: string) => v as ItemId;
export const asShellId = (v: string) => v as ShellId;
