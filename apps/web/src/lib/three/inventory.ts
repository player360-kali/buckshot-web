import type { ItemType } from "@buckshot/types";
import type { Vec3 } from "./animations/types";
import { SEATS, TABLE_TOP_Y, type SeatId } from "./layout";

const SLOT_COL_OFFSET = [-0.52, -0.28, 0.28, 0.52];
const SLOT_ROW_OFFSET = [0.45, 0.68];
const SLOT_Y = TABLE_TOP_Y - 0.04;

const SLOT_TO_COL = [0, 1, 0, 1, 2, 3, 2, 3] as const;
const SLOT_TO_ROW = [0, 0, 1, 1, 0, 0, 1, 1] as const;

const DIAGONAL_DEG = 45;

// Per-item base yaw offset (radians) — compensates for the item
// model's default orientation (which way its "handle/back" faces).
//
// Items exported W-E (facing ±X) — need +90° to face player (tangent):
//   glass, inverter, burner_phone, remote, adrenaline
// Items exported S-N (facing ±Z) — no offset, already tangent-aligned:
//   cigarettes, hand_saw, jammer
//   (beer — assume S-N, no offset; adjust if wrong)
const ITEM_BASE_YAW: Record<ItemType, number> = {
  beer: 0,
  cigarettes: (Math.PI / 4) * 8, // was 0 → 180° (orqa POV tomonga)
  hand_saw: 0,
  jammer: (Math.PI / 4) * 8, // was 0 → 180°
  magnifying_glass: Math.PI / 2, // was π/2 → -90° (yoki π/2 + π = 3π/2)
  inverter: Math.PI / 2,
  burner_phone: -Math.PI / 2,
  remote: -Math.PI / 2, // was π/2 → -90°
  adrenaline: Math.PI / 2,
};

function normalizeXZ(x: number, z: number): [number, number] {
  const len = Math.hypot(x, z) || 1;
  return [x / len, z / len];
}

export function inventorySlotWorld(seat: SeatId, slotIndex: number): Vec3 {
  const seatPos = SEATS[seat].position;
  const ax = seatPos[0];
  const az = seatPos[2];

  const [rx, rz] = normalizeXZ(-ax, -az);
  const tx = rz;
  const tz = -rx;

  const colIdx = SLOT_TO_COL[slotIndex] ?? 0;
  const rowIdx = SLOT_TO_ROW[slotIndex] ?? 0;

  const colOff = SLOT_COL_OFFSET[colIdx]!;
  const rowOff = SLOT_ROW_OFFSET[rowIdx]!;

  return [
    ax + rx * rowOff + tx * colOff,
    SLOT_Y,
    az + rz * rowOff + tz * colOff,
  ];
}

export function inventorySlotRotation(
  seat: SeatId,
  slotIndex: number,
  itemType: ItemType,
): number {
  const colIdx = SLOT_TO_COL[slotIndex] ?? 0;
  const rowIdx = SLOT_TO_ROW[slotIndex] ?? 0;
  const blockCol = colIdx % 2;

  // Diagonal pattern (verified for N POV):
  //   row 0 (near character): /\ — left -45° (left/CCW), right +45° (right/CW)
  //   row 1 (near center):    \/ — left +45° (right/CW), right -45° (left/CCW)
  //
  // sign = +1 → rotate right (CW), -1 → rotate left (CCW)
  const sign: 1 | -1 =
    rowIdx === 0 ? (blockCol === 0 ? 1 : -1) : blockCol === 0 ? -1 : 1;

  // Seat's tangent direction.
  // N POV: seat rotationY = π/2 → tangent = π (facing player).
  // Use seatYaw directly (not + π/2) — already the tangent.
  const seatYaw = SEATS[seat].rotationY;
  const tangentYaw = seatYaw;

  // Per-item default orientation compensation
  const itemBase = ITEM_BASE_YAW[itemType];

  return tangentYaw + itemBase + (sign * (DIAGONAL_DEG * Math.PI)) / 180;
}

export const INVENTORY_ITEM_SCALE = 0.1;

export function inventorySlotsForSeat(seat: SeatId): Vec3[] {
  return Array.from({ length: 8 }, (_, i) => inventorySlotWorld(seat, i));
}

export function targetAreaWorld(seat: SeatId): Vec3 {
  const s = SEATS[seat];
  return [s.position[0], s.position[1] + 0.3, s.position[2]];
}
