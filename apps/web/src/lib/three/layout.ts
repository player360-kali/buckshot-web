import type { Vec3 } from "./animations/types";

export const SCENE_SCALE = 0.1;
export const TABLE_RADIUS = 1.13;
export const TABLE_TOP_Y = 0.054;

export type SeatId = "N" | "E" | "S" | "W";
export const SEAT_ORDER: readonly SeatId[] = ["N", "E", "S", "W"];

const SEATS_FOR_COUNT: Record<number, readonly SeatId[]> = {
  2: ["N", "S"],
  3: ["N", "E", "S"],
  4: ["N", "E", "S", "W"],
};

export function activeSeats(totalPlayers: number): readonly SeatId[] {
  return SEATS_FOR_COUNT[totalPlayers] ?? SEAT_ORDER;
}

export function seatForPlayerIndex(
  index: number,
  totalPlayers: number,
): SeatId {
  const order = SEATS_FOR_COUNT[totalPlayers] ?? SEAT_ORDER;
  return order[index % order.length]!;
}

/** The other seats as seen from `seat`: screen left, ahead, screen right. */
export function seatsAround(seat: SeatId) {
  const index = SEAT_ORDER.indexOf(seat);
  const at = (step: number) => SEAT_ORDER[(index + step) % SEAT_ORDER.length]!;
  return { left: at(1), ahead: at(2), right: at(3) };
}

export interface SeatInfo {
  position: Vec3;
  camera: Vec3;
  rotationY: number;
}

export const SEATS: Record<SeatId, SeatInfo> = {
  N: {
    position: [0, 0.6, -TABLE_RADIUS - 0.2],
    camera: [0, TABLE_TOP_Y + 0.5, -TABLE_RADIUS - 0.85],
    rotationY: -Math.PI / 2,
  },
  E: {
    position: [TABLE_RADIUS + 0.2, 0.6, 0],
    camera: [TABLE_RADIUS + 0.85, 1.5, 0],
    rotationY: -Math.PI,
  },
  S: {
    position: [0, 0.6, TABLE_RADIUS + 0.2],
    camera: [0, 1.5, TABLE_RADIUS + 0.85],
    rotationY: Math.PI / 2,
  },
  W: {
    position: [-TABLE_RADIUS - 0.2, 0.6, 0],
    camera: [-TABLE_RADIUS - 0.85, 1.5, 0],
    rotationY: 0,
  },
};

export const CAMERA_TARGET: Vec3 = [0, 0.3, 0];

export const SHOTGUN_AIM: Record<SeatId, Vec3> = {
  N: [0, 0, 0],
  E: [0, Math.PI / 2, 0],
  S: [0, Math.PI, 0],
  W: [0, -Math.PI / 2, 0],
};

// ── CENTRAL_ROTATION ────────────────────────────────────────
// Health counter tabiiy "front"i -Z deb faraz qilamiz.
// N va S almashtirildi (rotatsiya ham position bilan birga).
const CENTRAL_ROTATION: Record<SeatId, number> = {
  N: 0,
  E: -Math.PI / 2,
  S: Math.PI,
  W: Math.PI / 2,
};

// ── HEALTH_COUNTER_WORLD ────────────────────────────────────
// N seat -Z tomonda, S seat +Z tomonda.
// X offset — o'yinchining o'ng tomoni (E/W bilan izchil).
const HEALTH_COUNTER_WORLD: Record<SeatId, Vec3> = {
  N: [-0.32, 0.08, -1.1],
  E: [1.1, 0.08, -0.32],
  S: [0.32, 0.08, 1.1],
  W: [-1.1, 0.08, 0.32],
};

// === Health counter ===
export const HEALTH_COUNTER_CENTER: Vec3 = [-Math.PI, 0.6, -11.06];
export const HEALTH_COUNTER_CHARGER: Vec3 = [-Math.PI - 0.6, 0.82, -10.94];

// === Player monitor ===
/**
 * Reference: E seat monitor in Godot — position [7.78, -3, 0],
 * rotation [0, 180°, 0]. Values below in scaled meters (Godot ÷ 10).
 * Derived by 90° steps around Y from E (see MONITOR_ROTATION).
 */
export const MONITOR_WORLD: Record<SeatId, Vec3> = {
  N: [0, -0.03, -0.778],
  E: [0.778, -0.03, 0],
  S: [0, -0.03, 0.778],
  W: [-0.778, -0.03, 0],
};

/** Derived by 90° steps around Y from E (180°). */
const MONITOR_ROTATION: Record<SeatId, number> = {
  N: Math.PI / 2,
  E: 0,
  S: -Math.PI / 2,
  W: Math.PI,
};

/** User reset node position to [0,0,0] before export → natural center = origin. */
export const MONITOR_CENTER: Vec3 = [0, 0, 0];

/** Charge row offset inside monitor's local space. TODO: measure via Model tab. */
export const MONITOR_CHARGER: Vec3 = [0, 0, 0];

// === Placement helpers ===
export interface Placement {
  position: Vec3;
  rotationY: number;
}

function rotateYVec(v: Vec3, angle: number): Vec3 {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  return [v[0] * cosA + v[2] * sinA, v[1], -v[0] * sinA + v[2] * cosA];
}

function placeAt(
  localCenter: Vec3,
  worldDesired: Vec3,
  rotationY: number,
): Placement {
  const rotated = rotateYVec(localCenter, rotationY);
  return {
    position: [
      worldDesired[0] / SCENE_SCALE - rotated[0],
      worldDesired[1] / SCENE_SCALE - rotated[1],
      worldDesired[2] / SCENE_SCALE - rotated[2],
    ],
    rotationY,
  };
}

export function healthCounterTransform(seat: SeatId): Placement {
  return placeAt(
    HEALTH_COUNTER_CENTER,
    HEALTH_COUNTER_WORLD[seat],
    CENTRAL_ROTATION[seat],
  );
}

export function monitorCounterTransform(seat: SeatId): Placement {
  return placeAt(MONITOR_CENTER, MONITOR_WORLD[seat], MONITOR_ROTATION[seat]);
}

// ── BRIEFCASE PER SEAT ───────────────────────────────────────
// N seat anchor — user-tuned default (verified in Scene tab).
// Other seats derived by rotating this anchor around table center
// by (seat.rotationY - N.rotationY).
//
// NOTE: these values are NOT from SEATS[seat].position — briefcase
// sits at its own offset from center, not at seat position.
const BRIEFCASE_N_POSITION: Vec3 = [-0.08, 1, -9];
const BRIEFCASE_N_ROTATION: Vec3 = [0, Math.PI / 2, 0];

export function briefcaseTransformForSeat(seat: SeatId): {
  position: Vec3;
  rotation: Vec3;
} {
  // Angle from N → seat (0 for N, ±90° for E/W, 180° for S)
  const angleDiff = SEATS[seat].rotationY - SEATS.N.rotationY;
  const position = rotateYVec(BRIEFCASE_N_POSITION, angleDiff);
  const rotation: Vec3 = [
    BRIEFCASE_N_ROTATION[0],
    BRIEFCASE_N_ROTATION[1] + angleDiff,
    BRIEFCASE_N_ROTATION[2],
  ];
  return { position, rotation };
}
