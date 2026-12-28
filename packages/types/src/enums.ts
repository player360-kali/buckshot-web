export type ShellType = "live" | "blank";

export type GamePhase =
  "lobby" | "starting" | "playing" | "round_end" | "game_end";

export type TurnActionType = "shoot_self" | "shoot_opponent" | "use_item";

export type ItemType =
  | "hand_saw"
  | "magnifying_glass"
  | "cigarettes"
  | "beer"
  | "handcuffs"
  | "inverter"
  | "burner_phone"
  | "expired_medicine"
  | "adrenaline"
  | "remote"
  | "jammer";

export type DisconnectReason = "timeout" | "client_disconnect" | "kicked";
