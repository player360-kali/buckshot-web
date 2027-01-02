import { useMemo, type RefObject } from "react";
import { Object3D, Vector3 } from "three";
import { CAMERA_POV } from "@/lib/three/cameras";
import { SCENE_SCALE, SEATS, type SeatId } from "@/lib/three/layout";

/** Gun in an opponent's hands, relative to their seat. */
const HELD = { towardCenter: 0.45, height: 0.15 };
const HELD_ROTATION: [number, number, number] = [Math.PI / 2, Math.PI / 4, 0];

/** First person: offset from the camera. */
const POV = { forward: 0.58, right: 0.23, up: -0.16, scale: 0.05 };
/** Turns the muzzle (-X) toward the aim point, then rolls the gun upright. */
const POV_ROTATION: [number, number, number, "YXZ"] = [
  -Math.PI / 8,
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
}: AnchorProps & { seat: SeatId; aimAt: SeatId | null }) {
  const [x, y, z] = SEATS[seat].position;
  const toCenter = new Vector3(-x, 0, -z).normalize();
  const position = new Vector3(x, y + HELD.height, z).addScaledVector(
    toCenter,
    HELD.towardCenter,
  );

  // Facing: table centre by default, the target while shooting, and back
  // at the holder for a self shot.
  const direction = toCenter.clone();
  if (aimAt === seat) direction.negate();
  else if (aimAt) {
    const [tx, , tz] = SEATS[aimAt].position;
    direction.set(tx - x, 0, tz - z);
  }
  const yaw = Math.atan2(direction.z, -direction.x);

  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <group ref={anchorRef} rotation={HELD_ROTATION} scale={SCENE_SCALE} />
    </group>
  );
}

export function PovAnchor({
  anchorRef,
  seat,
  aimAt,
}: AnchorProps & { seat: SeatId; aimAt: SeatId | null }) {
  const pose = useMemo(() => {
    const camera = CAMERA_POV[seat];
    const forward = new Vector3(...camera.target)
      .sub(new Vector3(...camera.position))
      .normalize();
    const right = new Vector3()
      .crossVectors(forward, new Vector3(0, 1, 0))
      .normalize();
    const position = new Vector3(...camera.position)
      .addScaledVector(forward, POV.forward)
      .addScaledVector(right, POV.right)
      .add(new Vector3(0, POV.up, 0));

    const aim = aimAt ? SEATS[aimAt].position : camera.target;
    const orientation = new Object3D();
    orientation.position.copy(position);
    orientation.lookAt(aim[0], aim[1] + (aimAt ? 0.3 : 0), aim[2]);
    return { position, quaternion: orientation.quaternion.clone() };
  }, [aimAt, seat]);

  return (
    <group position={pose.position} quaternion={pose.quaternion}>
      <group ref={anchorRef} rotation={POV_ROTATION} scale={POV.scale} />
    </group>
  );
}
