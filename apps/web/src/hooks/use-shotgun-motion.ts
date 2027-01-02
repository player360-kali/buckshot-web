import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, Object3D, Quaternion, Vector3, type Group } from "three";
import { CAMERA_POV } from "@/lib/three/cameras";
import { SCENE_SCALE, SEATS, type SeatId } from "@/lib/three/layout";

export type ShotgunPlacement = "on-table" | "pov" | "held";

export interface ShotgunMotionOptions {
  mode: ShotgunPlacement;
  locked: boolean;
  povSeat: SeatId;
  /** Seat of the opponent holding the gun, used when mode is "held". */
  holderSeat?: SeatId | undefined;
  tableStep: number;
  aimAt?: SeatId | null;
  firing?: boolean;
  onArrival?: (() => void) | undefined;
}

const MOVE_MS = 500;
const TABLE_TURN_MS = 800;
const LOCK_MS = 400;
const AIM_MS = 180;
const LOCKED_Z = -Math.PI / 2;
const POV_SCALE = 0.05;
/** Gun in an opponent's hands, relative to their seat. Tune to taste. */
const HELD = { towardCenter: 0.45, height: 0.15, scale: SCENE_SCALE };

interface RotationMove {
  from: Quaternion;
  to: Quaternion;
  elapsed: number;
  duration: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useShotgunMotion({
  mode,
  locked,
  povSeat,
  holderSeat,
  tableStep,
  aimAt = null,
  firing = false,
  onArrival,
}: ShotgunMotionOptions) {
  const groupRef = useRef<Group>(null);
  const previousRef = useRef<{
    mode: ShotgunPlacement;
    tableStep: number;
    locked: boolean;
    aimAt: SeatId | null;
  } | null>(null);
  const rotationMoveRef = useRef<RotationMove>({
    from: new Quaternion(),
    to: new Quaternion(),
    elapsed: 1,
    duration: 1,
  });
  const positionMoveRef = useRef({
    elapsed: MOVE_MS,
    from: new Vector3(),
    to: new Vector3(),
  });
  const scaleMoveRef = useRef({ from: SCENE_SCALE, to: SCENE_SCALE });
  const arrivedRef = useRef(false);
  const firingRef = useRef({ elapsed: 200, previous: false });

  const povPosition = useMemo(() => {
    const camera = CAMERA_POV[povSeat];
    const forward = new Vector3(
      camera.target[0] - camera.position[0],
      camera.target[1] - camera.position[1],
      camera.target[2] - camera.position[2],
    ).normalize();
    const right = new Vector3()
      .crossVectors(forward, new Vector3(0, 1, 0))
      .normalize();
    return new Vector3(...camera.position)
      .addScaledVector(forward, 0.58)
      .addScaledVector(right, 0.23)
      .add(new Vector3(0, -0.16, 0));
  }, [povSeat]);
  const tableRotationY = Math.PI + tableStep * (Math.PI / 2);
  const tablePosition = useMemo(() => new Vector3(0, 0.1, 0), []);
  const heldPosition = useMemo(() => {
    const [x, y, z] = SEATS[holderSeat ?? povSeat].position;
    const toCenter = new Vector3(-x, 0, -z).normalize();
    return new Vector3(x, y + HELD.height, z).addScaledVector(
      toCenter,
      HELD.towardCenter,
    );
  }, [holderSeat, povSeat]);
  const modePosition =
    mode === "pov"
      ? povPosition
      : mode === "held"
        ? heldPosition
        : tablePosition;
  const modeScale =
    mode === "pov" ? POV_SCALE : mode === "held" ? HELD.scale : SCENE_SCALE;
  const targetQuaternion = useMemo(() => {
    if (mode === "on-table") {
      return new Quaternion().setFromEuler(
        new Euler(0, tableRotationY, locked ? LOCKED_Z : 0),
      );
    }
    if (mode === "held") {
      // The model's muzzle is on -X: turn it toward the table centre.
      const { x, z } = heldPosition;
      return new Quaternion().setFromEuler(new Euler(0, Math.atan2(-z, x), 0));
    }
    const camera = CAMERA_POV[povSeat];
    const aimPosition = aimAt ? SEATS[aimAt].position : camera.target;
    const orientation = new Object3D();
    orientation.position.copy(povPosition);
    orientation.lookAt(
      aimPosition[0],
      aimPosition[1] + (aimAt ? 0.3 : 0),
      aimPosition[2],
    );
    return orientation.quaternion.clone();
  }, [aimAt, heldPosition, locked, mode, povPosition, povSeat, tableRotationY]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const previous = previousRef.current;
    if (!previous) {
      if (mode === "on-table") group.quaternion.copy(targetQuaternion);
      previousRef.current = { mode, tableStep, locked, aimAt };
      return;
    }

    let duration = AIM_MS;
    if (previous.locked !== locked) duration = LOCK_MS;
    else if (previous.mode === "pov" && mode === "on-table" && locked) {
      duration = LOCK_MS;
    } else if (previous.mode !== mode) duration = MOVE_MS;
    else if (previous.tableStep !== tableStep) duration = TABLE_TURN_MS;
    rotationMoveRef.current = {
      from: group.quaternion.clone(),
      to: targetQuaternion.clone(),
      elapsed: 0,
      duration,
    };

    if (previous.mode !== mode) {
      positionMoveRef.current = {
        elapsed: 0,
        from: group.position.clone(),
        to: modePosition.clone(),
      };
      scaleMoveRef.current = { from: group.scale.x, to: modeScale };
      arrivedRef.current = false;
    } else {
      positionMoveRef.current.to.copy(modePosition);
      scaleMoveRef.current.to = modeScale;
    }
    previousRef.current = { mode, tableStep, locked, aimAt };
  }, [
    aimAt,
    locked,
    mode,
    modePosition,
    modeScale,
    tableStep,
    targetQuaternion,
  ]);

  useEffect(() => {
    if (firing && !firingRef.current.previous) firingRef.current.elapsed = 0;
    firingRef.current.previous = firing;
  }, [firing]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    firingRef.current.elapsed = Math.min(
      200,
      firingRef.current.elapsed + delta * 1000,
    );

    const positionMove = positionMoveRef.current;
    if (positionMove.elapsed < MOVE_MS) {
      positionMove.elapsed = Math.min(
        MOVE_MS,
        positionMove.elapsed + delta * 1000,
      );
      const t = easeOutCubic(positionMove.elapsed / MOVE_MS);
      group.position.lerpVectors(positionMove.from, positionMove.to, t);
      group.scale.setScalar(
        scaleMoveRef.current.from +
          (scaleMoveRef.current.to - scaleMoveRef.current.from) * t,
      );
      if (positionMove.elapsed >= MOVE_MS && !arrivedRef.current) {
        arrivedRef.current = true;
        if (mode === "pov") onArrival?.();
      }
    } else {
      group.position.copy(modePosition);
      group.scale.setScalar(modeScale);
    }

    const rotationMove = rotationMoveRef.current;
    if (rotationMove.elapsed < rotationMove.duration) {
      rotationMove.elapsed = Math.min(
        rotationMove.duration,
        rotationMove.elapsed + delta * 1000,
      );
      const t = easeOutCubic(rotationMove.elapsed / rotationMove.duration);
      group.quaternion.slerpQuaternions(rotationMove.from, rotationMove.to, t);
    } else {
      group.quaternion.copy(targetQuaternion);
    }

    if (firing) {
      const recoil =
        Math.sin((firingRef.current.elapsed / 200) * Math.PI) * 0.15;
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

  return { groupRef, position: modePosition, scale: modeScale };
}
