import type { AnimationStep } from "./types";

export const SHOOT_SELF_SEQUENCE: AnimationStep[] = [
  { id: "raise", name: "shotgun:aim-self", duration: 0.4 },
  { id: "fire", name: "shotgun:fire", duration: 0.3 },
  { id: "return", name: "shotgun:idle", duration: 0.35 },
];

export const SHOOT_OPPONENT_SEQUENCE: AnimationStep[] = [
  { id: "raise", name: "shotgun:aim-opponent", duration: 0.4 },
  { id: "fire", name: "shotgun:fire", duration: 0.3 },
  { id: "return", name: "shotgun:idle", duration: 0.35 },
];
