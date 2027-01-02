import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, Vector3, type Group, type Object3D } from "three";
import { CAMERA_POV } from "@/lib/three/cameras";
import type { SeatId } from "@/lib/three/layout";

export type ShotgunPlacement = "on-table" | "pov" | "held";

/** Empty groups that mark where the gun sits in each placement. */
export type ShotgunAnchorRefs = Record<
  ShotgunPlacement,
  RefObject<Object3D | null>
>;

export interface ShotgunMotionOptions {
  anchors?: ShotgunAnchorRefs | undefined;
  mode: ShotgunPlacement;
  povSeat: SeatId;
  /** Seat of the opponent holding the gun, used when mode is "held". */
  holderSeat?: SeatId | undefined;
  aimAt?: SeatId | null;
  firing?: boolean;
  onArrival?: (() => void) | undefined;
}

const MOVE_MS = 500;
const AIM_MS = 180;
const RECOIL_MS = 200;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Makes the gun follow the anchor of its current placement. The gun must be a
 * child of an untransformed group, because anchors are read in world space.
 */
export function useShotgunMotion({
  anchors,
  mode,
  povSeat,
  holderSeat,
  aimAt = null,
  firing = false,
  onArrival,
}: ShotgunMotionOptions) {
  const groupRef = useRef<Group>(null);
  const blend = useRef({
    key: "",
    mode,
    elapsed: 0,
    duration: 0,
    position: new Vector3(),
    quaternion: new Quaternion(),
    scale: new Vector3(),
  });
  const target = useRef({
    position: new Vector3(),
    quaternion: new Quaternion(),
    scale: new Vector3(),
  });
  const recoilMs = useRef(RECOIL_MS);
  const wasFiring = useRef(false);

  useFrame((_, delta) => {
    const group = groupRef.current;
    const anchor = anchors?.[mode].current;
    if (!group || !anchor) return;

    const to = target.current;
    anchor.getWorldPosition(to.position);
    anchor.getWorldQuaternion(to.quaternion);
    anchor.getWorldScale(to.scale);

    // A new placement, holder or aim starts a blend from where the gun is now.
    const from = blend.current;
    const key = `${mode}:${holderSeat ?? ""}:${aimAt ?? ""}`;
    let arrived = false;
    if (from.key !== key) {
      const first = from.key === "";
      from.duration = first ? 0 : from.mode !== mode ? MOVE_MS : AIM_MS;
      from.elapsed = 0;
      from.key = key;
      from.mode = mode;
      from.position.copy(group.position);
      from.quaternion.copy(group.quaternion);
      from.scale.copy(group.scale);
    }

    if (from.elapsed < from.duration) {
      from.elapsed = Math.min(from.duration, from.elapsed + delta * 1000);
      arrived = from.elapsed >= from.duration && from.duration === MOVE_MS;
    }
    const t =
      from.duration > 0 ? easeOutCubic(from.elapsed / from.duration) : 1;
    group.position.lerpVectors(from.position, to.position, t);
    group.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t);
    group.scale.lerpVectors(from.scale, to.scale, t);
    if (arrived && mode === "pov") onArrival?.();

    if (firing && !wasFiring.current) recoilMs.current = 0;
    wasFiring.current = firing;
    recoilMs.current = Math.min(RECOIL_MS, recoilMs.current + delta * 1000);
    if (firing) {
      const recoil = Math.sin((recoilMs.current / RECOIL_MS) * Math.PI) * 0.15;
      if (mode === "pov") {
        const camera = CAMERA_POV[povSeat];
        const forward = new Vector3(
          camera.target[0] - camera.position[0],
          camera.target[1] - camera.position[1],
          camera.target[2] - camera.position[2],
        ).normalize();
        group.position.addScaledVector(forward, -recoil);
      } else {
        group.position.z -= recoil;
      }
    }
  });

  return groupRef;
}
