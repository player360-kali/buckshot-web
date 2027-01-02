import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { seatsAround, type SeatId } from "@/lib/three/layout";
import type { ScenePlayer } from "./GameSceneContent";

interface AimControllerProps {
  active: boolean;
  mySeat: SeatId;
  players: readonly ScenePlayer[];
  onAimChange?: ((seat: SeatId | null) => void) | undefined;
  onShoot?: ((seat: SeatId) => void) | undefined;
}

/** Screen edges of the aim zones, in -1..1 coordinates. */
const SIDE_ZONE = 0.33;
const SELF_ZONE = -0.5;
const SWIPE_PX = 40;

/**
 * Aiming picks a player by screen zone, not by what is under the cursor: the
 * camera turns toward the target, which would otherwise move it away again.
 * Mouse: left / middle / right / bottom, click to shoot. Touch: swipe left or
 * right to step between players, down for yourself, tap the middle to shoot.
 */
export function AimController({
  active,
  mySeat,
  players,
  onAimChange,
  onShoot,
}: AimControllerProps) {
  const gl = useThree((state) => state.gl);
  const aimRef = useRef<SeatId | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!active) return;
    const element = gl.domElement;
    const { left, ahead, right } = seatsAround(mySeat);
    const alive = (seat: SeatId) =>
      players.some((player) => player.seat === seat && player.hp > 0);
    const aim = (seat: SeatId) => {
      if (seat === aimRef.current) return;
      if (seat !== mySeat && !alive(seat)) return;
      aimRef.current = seat;
      onAimChange?.(seat);
    };
    const zone = (event: { clientX: number; clientY: number }) => {
      const box = element.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = 1 - ((event.clientY - box.top) / box.height) * 2;
      return { x, y };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const { x, y } = zone(event);
      if (y < SELF_ZONE) aim(mySeat);
      else aim(x < -SIDE_ZONE ? left : x > SIDE_ZONE ? right : ahead);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        if (event.button === 0 && aimRef.current) onShoot?.(aimRef.current);
        return;
      }
      touchRef.current = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      const start = touchRef.current;
      touchRef.current = null;
      if (!start || event.pointerType === "mouse") return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) {
        const { x, y } = zone(event);
        const inMiddle = Math.abs(x) < SIDE_ZONE && Math.abs(y) < 0.5;
        if (inMiddle && aimRef.current) onShoot?.(aimRef.current);
      } else if (Math.abs(dy) > Math.abs(dx)) {
        if (dy > 0) aim(mySeat);
        else aim(ahead);
      } else {
        const order = [left, ahead, right].filter(alive);
        const current = aimRef.current ?? ahead;
        const index = Math.max(0, order.indexOf(current));
        const next = order[index + (dx > 0 ? 1 : -1)];
        aim(next ?? order[index]!);
      }
    };

    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointerup", onPointerUp);
    return () => {
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointerup", onPointerUp);
    };
  }, [active, gl, mySeat, onAimChange, onShoot, players]);

  // Put the gun down: forget the aim.
  useEffect(() => {
    if (active) return;
    aimRef.current = null;
    onAimChange?.(null);
  }, [active, onAimChange]);

  return null;
}
