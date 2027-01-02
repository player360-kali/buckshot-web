import type { Vec3 } from "./animations/types";
import { SEATS, type SeatId } from "./layout";

export const CAMERA_FOV = 58.5;
export const CAMERA_NEAR = 0.05;
export const CAMERA_FAR = 4000;

// Godot pitch = -42.6° → user confirmed -38° looks ideal to table.
const GODOT_PITCH_DEG = -38;
const GODOT_YAW_E_DEG = -270;

const CAM_DIST = 1.419;
const CAM_HEIGHT = 0.856;
const POV_TARGET_Y = 0.054;

const SEAT_POSITION_ANGLE: Record<SeatId, number> = {
  E: 0,
  N: 90,
  W: 180,
  S: 270,
};

const SEAT_LOOK_YAW_ADJUST: Record<SeatId, number> = {
  E: 0,
  N: 0,
  W: 0,
  S: 0,
};

function deg2rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function forwardFromEuler(pitchDeg: number, yawDeg: number): Vec3 {
  const pitch = deg2rad(pitchDeg);
  const yaw = deg2rad(yawDeg);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [-cp * sy, sp, -cp * cy];
}

function seatCameraPosition(seat: SeatId): Vec3 {
  const angle = deg2rad(SEAT_POSITION_ANGLE[seat]);
  return [CAM_DIST * Math.cos(angle), CAM_HEIGHT, -CAM_DIST * Math.sin(angle)];
}

function seatCameraTarget(seat: SeatId): Vec3 {
  const position = seatCameraPosition(seat);
  const yawDeg =
    GODOT_YAW_E_DEG + SEAT_POSITION_ANGLE[seat] + SEAT_LOOK_YAW_ADJUST[seat];
  const forward = forwardFromEuler(GODOT_PITCH_DEG, yawDeg);
  const distance =
    (CAM_HEIGHT - POV_TARGET_Y) / Math.sin(deg2rad(-GODOT_PITCH_DEG));
  return [
    position[0] + forward[0] * distance,
    position[1] + forward[1] * distance,
    position[2] + forward[2] * distance,
  ];
}

export interface CameraState {
  position: Vec3;
  target: Vec3;
  fov: number;
}

export type CameraView =
  | { kind: "pov"; seat: SeatId }
  | { kind: "tableCenter" }
  | { kind: "shellMachine" }
  | { kind: "inventory" }
  | { kind: "focusPlayer"; seat: SeatId }
  | { kind: "aim"; seat: SeatId };

export const CAMERA_POV: Record<SeatId, CameraState> = {
  N: {
    position: seatCameraPosition("N"),
    target: seatCameraTarget("N"),
    fov: CAMERA_FOV,
  },
  E: {
    position: seatCameraPosition("E"),
    target: seatCameraTarget("E"),
    fov: CAMERA_FOV,
  },
  S: {
    position: seatCameraPosition("S"),
    target: seatCameraTarget("S"),
    fov: CAMERA_FOV,
  },
  W: {
    position: seatCameraPosition("W"),
    target: seatCameraTarget("W"),
    fov: CAMERA_FOV,
  },
};

// Fixed views — kept for future use (debug / pickup animations)
export const CAMERA_TABLE_CENTER: CameraState = {
  position: [0, 1.5, 2.0],
  target: [0, 0.2, 0],
  fov: CAMERA_FOV,
};

export const CAMERA_INVENTORY: CameraState = {
  position: [0.6, 1.0, 1.1],
  target: [0.4, 0.4, 0.4],
  fov: 50,
};

// ────────────────────────────────────────────────────────────
// SHELL MACHINE VIEW — per seat
// Camera at seat POV position, rotated around Y by ROTATE_DEG,
// looking at shell machine center. ROTATE_DEG=150 → diagonal "/".
// ────────────────────────────────────────────────────────────
const SHELL_MACHINE_ROTATE_DEG = 0;
const SHELL_MACHINE_TARGET_Y = 0.1;
const SHELL_MACHINE_FOV = 30;

export function cameraShellMachineFor(seat: SeatId): CameraState {
  const pov = CAMERA_POV[seat];
  const rot = deg2rad(SHELL_MACHINE_ROTATE_DEG);
  const cos = Math.cos(rot + 1.2);
  const sin = Math.sin(rot);
  const px = pov.position[0];
  const pz = pov.position[2];
  const newPx = px * cos - pz * sin;
  const newPz = px * sin + pz * cos;
  return {
    position: [newPx, pov.position[1], newPz],
    target: [0, SHELL_MACHINE_TARGET_Y, 0],
    fov: SHELL_MACHINE_FOV,
  };
}

export const CAMERA_SHELL_MACHINE: CameraState = cameraShellMachineFor("N");

// ────────────────────────────────────────────────────────────
// FOCUS PLAYER — per seat pair
// Lower aim (FOCUS_TARGET_Y = 0.15) → ~33% table visible, head still in frame.
// Increase FOCUS_TARGET_Y to see less table; decrease for more.
// ────────────────────────────────────────────────────────────
const FOCUS_TARGET_Y = 0.4;
const FOCUS_SHIFT = 0;
/** 0 = own view, 1 = straight at the player. Keeps the table in frame. */
const FOCUS_AMOUNT = 0.45;

export function cameraFocusPlayer(
  povSeat: SeatId,
  targetSeat: SeatId,
): CameraState {
  if (povSeat === targetSeat) return CAMERA_POV[povSeat];

  const povCam = CAMERA_POV[povSeat];
  const tgtCam = CAMERA_POV[targetSeat];
  const tgtSeat = SEATS[targetSeat];

  const position: Vec3 = [
    povCam.position[0] * (1 - FOCUS_SHIFT) + tgtCam.position[0] * FOCUS_SHIFT,
    povCam.position[1],
    povCam.position[2] * (1 - FOCUS_SHIFT) + tgtCam.position[2] * FOCUS_SHIFT,
  ];

  return {
    position,
    target: [
      povCam.target[0] +
        (tgtSeat.position[0] - povCam.target[0]) * FOCUS_AMOUNT,
      povCam.target[1] + (FOCUS_TARGET_Y - povCam.target[1]) * FOCUS_AMOUNT,
      povCam.target[2] +
        (tgtSeat.position[2] - povCam.target[2]) * FOCUS_AMOUNT,
    ],
    fov: povCam.fov,
  };
}

/** How far the view turns toward the player being aimed at (0..1). */
const AIM_FOCUS = 0.65;

/** The gun holder's view, turned toward the target. */
export function cameraAim(povSeat: SeatId, targetSeat: SeatId): CameraState {
  const pov = CAMERA_POV[povSeat];
  const [x, , z] = SEATS[targetSeat].position;
  const mix = (from: number, to: number) => from + (to - from) * AIM_FOCUS;
  return {
    position: pov.position,
    target: [
      mix(pov.target[0], x),
      mix(pov.target[1], FOCUS_TARGET_Y),
      mix(pov.target[2], z),
    ],
    fov: pov.fov,
  };
}

export function cameraStateFor(
  view: CameraView,
  povSeat?: SeatId,
): CameraState {
  switch (view.kind) {
    case "pov":
      return CAMERA_POV[view.seat];
    case "tableCenter":
      return CAMERA_TABLE_CENTER;
    case "shellMachine":
      return povSeat ? cameraShellMachineFor(povSeat) : CAMERA_SHELL_MACHINE;
    case "inventory":
      return CAMERA_INVENTORY;
    case "aim":
      return cameraAim(povSeat ?? "N", view.seat);
    case "focusPlayer":
      return povSeat
        ? cameraFocusPlayer(povSeat, view.seat)
        : CAMERA_POV[view.seat];
  }
}
