import { useMemo, type RefObject } from "react";
import { Object3D, Vector3 } from "three";
import { cameraAim, CAMERA_POV } from "@/lib/three/cameras";
import { SCENE_SCALE, SEATS, type SeatId } from "@/lib/three/layout";
import { gunQuaternion } from "@/lib/three/shotgun-pose";

/**
 * Gun in an opponent's hands. Heights are world Y, distances are measured on
 * the table plane.
 */
const HELD = {
  /** From the seat toward the table centre. */
  reach: 0.35,
  height: 0.55,
  /** How far the gun travels toward the target before firing. */
  lunge: 0.9,
  /** Gun centre to target; the muzzle reaches about 0.55 further. */
  minGap: 1,
};
/** Self shot: the gun is flipped and its muzzle put to the holder's mouth. */
const SELF = { muzzleLength: 0.55, rise: 0.45, mouthForward: 0.15 };
/** Self shot in first person: from under the table, aimed at the camera. */
const POV_SELF = { forward: 0.85, height: 0.31, scale: 0.07 };
const UP = new Vector3(0, 1, 0);

/** First person: offset from the camera. */
const POV = { forward: 0.58, right: 0.23, up: -0.16, scale: 0.05 };
/** While aiming at a player the gun moves toward the middle of the view. */
const POV_AIM_RIGHT = 0.08;
/** Turns the muzzle (-X) toward the aim point, then rolls the gun upright. */
const POV_ROTATION: [number, number, number, "YXZ"] = [
  -Math.PI / 8,
  Math.PI,
  Math.PI / 2,
  "YXZ",
];

/** Same as POV_ROTATION, tilted so the muzzle points exactly at the target. */
const POV_AIM_ROTATION: [number, number, number, "YXZ"] = [
  -Math.PI / 4,
  Math.PI,
  Math.PI / 2,
  "YXZ",
];

interface AnchorProps {
  anchorRef: RefObject<Object3D | null>;
}

/** Future hands: attach this anchor to the character's hand bone. */
export function HandAnchor({
  anchorRef,
  seat,
  aimAt,
  lunge,
}: AnchorProps & { seat: SeatId; aimAt: SeatId | null; lunge: boolean }) {
  const [x, y, z] = SEATS[seat].position;
  const facing = new Vector3(-x, 0, -z).normalize();
  const position = new Vector3(x, HELD.height, z).addScaledVector(
    facing,
    HELD.reach,
  );
  // At rest the gun lies across the body: seat N points it at E, and so on.
  let muzzle = new Vector3(facing.z, 0, -facing.x);
  let up = UP;

  if (aimAt === seat) {
    muzzle = facing.clone().negate().setY(SELF.rise).normalize();
    const mouth = new Vector3(x, y, z).addScaledVector(
      facing,
      SELF.mouthForward,
    );
    position.copy(mouth).addScaledVector(muzzle, -SELF.muzzleLength);
    up = new Vector3(0, -1, 0);
  } else if (aimAt) {
    const [tx, , tz] = SEATS[aimAt].position;
    muzzle = new Vector3(tx - position.x, 0, tz - position.z);
    const distance = muzzle.length();
    muzzle.normalize();
    if (lunge) {
      position.addScaledVector(
        muzzle,
        Math.min(HELD.lunge, Math.max(0, distance - HELD.minGap)),
      );
    }
  }

  return (
    <group position={position} quaternion={gunQuaternion(muzzle, up)}>
      <group ref={anchorRef} scale={SCENE_SCALE} />
    </group>
  );
}

export function PovAnchor({
  anchorRef,
  seat,
  aimAt,
  lunge,
  lookSeat,
}: AnchorProps & {
  seat: SeatId;
  aimAt: SeatId | null;
  lunge: boolean;
  /** Seat the camera is turned to, so the gun stays in view. */
  lookSeat: SeatId | null;
}) {
  const pose = useMemo(() => {
    const camera = lookSeat ? cameraAim(seat, lookSeat) : CAMERA_POV[seat];
    const forward = new Vector3(...camera.target)
      .sub(new Vector3(...camera.position))
      .normalize();
    const right = new Vector3()
      .crossVectors(forward, new Vector3(0, 1, 0))
      .normalize();
    const position = new Vector3(...camera.position)
      .addScaledVector(forward, POV.forward)
      .addScaledVector(right, aimAt ? POV_AIM_RIGHT : POV.right)
      .add(new Vector3(0, POV.up, 0));

    if (aimAt === seat) {
      const flat = new Vector3(forward.x, 0, forward.z).normalize();
      const low = new Vector3(...camera.position)
        .addScaledVector(flat, POV_SELF.forward)
        .setY(POV_SELF.height);
      const toCamera = new Vector3(...camera.position).sub(low);
      return {
        position: low,
        quaternion: gunQuaternion(toCamera, UP),
        self: true,
      };
    }
    const aim = aimAt ? SEATS[aimAt].position : camera.target;
    const orientation = new Object3D();
    orientation.position.copy(position);
    orientation.lookAt(aim[0], aim[1] + (aimAt ? 0.3 : 0), aim[2]);
    if (aimAt && lunge) {
      const toTarget = new Vector3(...aim).sub(position).setY(0);
      const travel = Math.min(
        HELD.lunge,
        Math.max(0, toTarget.length() - HELD.minGap),
      );
      position.addScaledVector(toTarget.normalize(), travel);
    }
    return {
      position,
      quaternion: orientation.quaternion.clone(),
      self: false,
    };
  }, [aimAt, lookSeat, lunge, seat]);

  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <group
        ref={anchorRef}
        rotation={
          pose.self ? [0, 0, 0] : aimAt ? POV_AIM_ROTATION : POV_ROTATION
        }
        scale={pose.self ? POV_SELF.scale : POV.scale}
      />
    </group>
  );
}
