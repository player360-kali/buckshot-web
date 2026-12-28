import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { SCENE_SCALE, SEATS, type SeatId } from "@/lib/three/layout";

const HEAD_SCALE = SCENE_SCALE * 2.5; // was *3 — smaller heads
const INDICATOR_Y = 0.8; // was 1.5 — closer to head

export interface CharacterHeadProps {
  seat: SeatId;
  isCurrent: boolean;
}

export function CharacterHead({ seat, isCurrent }: CharacterHeadProps) {
  const s = SEATS[seat];
  return (
    <group
      position={s.position}
      rotation={[0, s.rotationY, 0]}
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
