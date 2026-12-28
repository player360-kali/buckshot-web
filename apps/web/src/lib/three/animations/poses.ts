import type { Pose } from "./types";

/**
 * Shotgun poses relative to its resting position on the table.
 * Values are tuning parameters — adjust in DevPreviewPage.
 * Origin = table center at y=0.
 */
export const SHOTGUN_POSES: Record<string, Pose> = {
  idle: {
    position: [0, 0.15, 0.3],
    rotation: [0, Math.PI / 2, 0],
  },
  "aim-self": {
    position: [0, 0.5, 0.5],
    rotation: [Math.PI * 0.85, 0, 0],
  },
  "aim-opponent": {
    position: [0, 0.4, -0.2],
    rotation: [Math.PI * 0.1, 0, 0],
  },
  recoil: {
    position: [0, 0.5, -0.05],
    rotation: [Math.PI * 0.35, 0, 0],
  },
};
