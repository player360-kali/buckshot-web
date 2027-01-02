import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { SCENE_SCALE, SEATS, type SeatId } from "@/lib/three/layout";

const HEAD_SCALE = SCENE_SCALE * 2.5; // was *3 — smaller heads
const HIT_DROP = 1;
const INDICATOR_Y = 0.8; // was 1.5 — closer to head

export interface CharacterHeadProps {
  seat: SeatId;
  isCurrent: boolean;
  /** Player this one is pointing the gun at. */
  lookAt?: SeatId | null;
  /** Just shot: ducks under the table and comes back. */
  hit?: boolean;
}

export function CharacterHead({
  seat,
  isCurrent,
  lookAt = null,
  hit = false,
}: CharacterHeadProps) {
  const s = SEATS[seat];
  const groupRef = useRef<Group>(null);
  const initialPosition = useRef(s.position);
  const initialRotation = useRef<[number, number, number]>([0, s.rotationY, 0]);

  // The model faces +X. Turn toward the target, the short way round.
  let yaw = s.rotationY;
  if (lookAt && lookAt !== seat) {
    const [tx, , tz] = SEATS[lookAt].position;
    yaw = Math.atan2(-(tz - s.position[2]), tx - s.position[0]);
  }
  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const turn = yaw - group.rotation.y;
    const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
    group.rotation.y += shortest * MathUtils.damp(0, 1, 10, delta);
    const height = s.position[1] - (hit ? HIT_DROP : 0);
    group.position.y = MathUtils.damp(group.position.y, height, 9, delta);
  });

  return (
    <group
      ref={groupRef}
      position={initialPosition.current}
      rotation={initialRotation.current}
      scale={HEAD_SCALE}
    >
      <Model path={MODELS[seat]} />
      {isCurrent && (
        <mesh position={[0, INDICATOR_Y, 0]}>
          <sphereGeometry args={[0.18]} />
          <meshBasicMaterial color="#ffcc44" />
        </mesh>
      )}
    </group>
  );
}
