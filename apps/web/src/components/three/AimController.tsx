import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Sphere, Vector3 } from "three";
import { SEATS, type SeatId } from "@/lib/three/layout";
import type { ScenePlayer } from "./GameSceneContent";

interface AimControllerProps {
  active: boolean;
  mySeat: SeatId;
  players: readonly ScenePlayer[];
  onAimChange?: ((seat: SeatId | null) => void) | undefined;
  onShoot?: ((seat: SeatId) => void) | undefined;
}

export function AimController({
  active,
  mySeat,
  players,
  onAimChange,
  onShoot,
}: AimControllerProps) {
  const { camera, gl, pointer, raycaster } = useThree();
  const aimRef = useRef<SeatId | null>(null);
  const startTouchRef = useRef<{ x: number; y: number } | null>(null);

  useFrame(() => {
    if (!active) {
      if (aimRef.current !== null) {
        aimRef.current = null;
        onAimChange?.(null);
      }
      return;
    }

    let nextAim: SeatId | null = null;
    if (pointer.y < -0.5) {
      nextAim = mySeat;
    } else {
      let nearestDistance = Number.POSITIVE_INFINITY;
      const intersection = new Vector3();
      for (const player of players) {
        if (player.hp <= 0 || player.seat === mySeat) continue;
        const seatPosition = SEATS[player.seat].position;
        const center = new Vector3(
          seatPosition[0],
          seatPosition[1] + 0.3,
          seatPosition[2],
        );
        const hit = raycaster.ray.intersectSphere(
          new Sphere(center, 0.35),
          intersection,
        );
        if (!hit) continue;
        const distance = camera.position.distanceTo(hit);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nextAim = player.seat;
        }
      }
    }
    if (nextAim !== aimRef.current) {
      aimRef.current = nextAim;
      onAimChange?.(nextAim);
    }
  });

  useEffect(() => {
    if (!active) return;
    const element = gl.domElement;
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      const aimedAt = aimRef.current;
      if (aimedAt) onShoot?.(aimedAt);
    };
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) startTouchRef.current = { x: touch.clientX, y: touch.clientY };
    };
    const onTouchEnd = (event: TouchEvent) => {
      const start = startTouchRef.current;
      const touch = event.changedTouches[0];
      startTouchRef.current = null;
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = start.y - touch.clientY;
      const opponents = players
        .filter((player) => player.hp > 0 && player.seat !== mySeat)
        .map((player) => player.seat);
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) && opponents.length) {
        const currentIndex = aimRef.current
          ? opponents.indexOf(aimRef.current)
          : -1;
        const nextIndex =
          (currentIndex + (dx > 0 ? 1 : -1) + opponents.length) %
          opponents.length;
        const nextAim = opponents[nextIndex]!;
        aimRef.current = nextAim;
        onAimChange?.(nextAim);
      } else if (dy > 40) {
        onShoot?.(aimRef.current ?? mySeat);
      }
    };

    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("touchstart", onTouchStart, { passive: true });
    element.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("touchstart", onTouchStart);
      element.removeEventListener("touchend", onTouchEnd);
    };
  }, [active, gl, mySeat, onAimChange, onShoot, players]);

  return null;
}
