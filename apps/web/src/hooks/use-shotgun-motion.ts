import { useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Quaternion, Vector3, type Group, type Object3D } from "three";
import { CAMERA_POV } from "@/lib/three/cameras";
import { SEATS, type SeatId } from "@/lib/three/layout";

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
  /** The gun is pushed up to the target. */
  lunge?: boolean;
  firing?: boolean;
  onArrival?: (() => void) | undefined;
}

/** Transition timings and arc heights (world units). Tune to taste. */
const PICK_UP = { ms: 550, lift: 0.25 };
const DROP = { ms: 500, lift: 0.15 };
const HAND_OVER = { ms: 500, lift: 0.2 };
const AIM_MS = 220;
const RECOIL_MS = 200;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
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
  lunge = false,
  firing = false,
  onArrival,
}: ShotgunMotionOptions) {
  const groupRef = useRef<Group>(null);
  const blend = useRef({
    key: "",
    mode,
    elapsed: 0,
    duration: 0,
    lift: 0,
    /** A change of placement is still in flight. */
    moving: false,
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
    const key = `${mode}:${holderSeat ?? ""}:${aimAt ?? ""}:${lunge}`;
    if (from.key !== key) {
      const first = from.key === "";
      const move =
        mode === from.mode
          ? null
          : mode === "on-table"
            ? DROP
            : from.mode === "on-table"
              ? PICK_UP
              : HAND_OVER;
      from.duration = first ? 0 : (move?.ms ?? AIM_MS);
      from.lift = first ? 0 : (move?.lift ?? 0);
      from.moving ||= !first && move !== null;
      from.elapsed = 0;
      from.key = key;
      from.mode = mode;
      from.position.copy(group.position);
      from.quaternion.copy(group.quaternion);
      from.scale.copy(group.scale);
    }

    from.elapsed = Math.min(from.duration, from.elapsed + delta * 1000);
    const progress = from.duration > 0 ? from.elapsed / from.duration : 1;
    const t = easeInOutCubic(progress);
    group.position.lerpVectors(from.position, to.position, t);
    group.position.y += Math.sin(progress * Math.PI) * from.lift;
    group.quaternion.slerpQuaternions(from.quaternion, to.quaternion, t);
    group.scale.lerpVectors(from.scale, to.scale, t);
    if (from.moving && progress >= 1) {
      from.moving = false;
      if (mode === "pov") onArrival?.();
    }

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
      } else if (holderSeat) {
        // Kick back along the line of fire, whichever seat is holding.
        const [x, , z] = SEATS[holderSeat].position;
        const kick = new Vector3(-x, 0, -z);
        if (aimAt === holderSeat) kick.negate();
        else if (aimAt) {
          kick.set(
            SEATS[aimAt].position[0] - x,
            0,
            SEATS[aimAt].position[2] - z,
          );
        }
        group.position.addScaledVector(kick.normalize(), -recoil);
      }
    }
  });

  return groupRef;
}
