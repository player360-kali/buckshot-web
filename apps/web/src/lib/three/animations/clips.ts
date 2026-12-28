export const CLIPS = {
  shotgun: {
    path: "/anim/shotgun.glb",
    clips: [
      "RESET",
      "barrel grow",
      "barrel remove",
      "RESET2",
      "lock",
      "unlock",
      "RESET3",
      "lock2",
      "unlock2",
    ],
  },
  hands: {
    path: "/anim/hands.glb",
    clips: ["default", "default2", "default3", "default4"],
  },
  handsOnTable: {
    path: "/anim/hands_on_table.glb",
    clips: ["default", "default2", "default3", "default4"],
  },
  table: {
    path: "/anim/tabletop_blockout2.glb",
    clips: ["default", "default2", "default3", "default4"],
  },
  winnerLightshow: {
    path: "/anim/winner_lightshow.glb",
    clips: ["default", "default2", "default3", "default4"],
  },
  adrenaline: {
    path: "/anim/adrenaline.glb",
    clips: [
      "track_R_holding table",
      "track_R_reset position",
      "track_R_resting position",
      "track_R_shotgun trigger",
    ],
  },
} as const;

export type ClipModelKey = keyof typeof CLIPS;
export type ClipName<K extends ClipModelKey> =
  (typeof CLIPS)[K]["clips"][number];
