import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";

export interface JammerItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active" | "highlighted";
  activeButton?: "left" | "right" | "forward" | "confirm" | null;
}

const JAMMER_TOP_Y = 0.2;
const JAMMER_BOTTOM_X = 0.74;

export function JammerItem({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  state = "idle",
  activeButton = null,
}: JammerItemProps) {
  const body = useGLTF(MODELS.itemJammerBody);
  const btnLeft = useGLTF(MODELS.itemJammerButtonLeft);
  const btnRight = useGLTF(MODELS.itemJammerButtonRight);
  const btnForward = useGLTF(MODELS.itemJammerButtonForward);
  const btnConfirm = useGLTF(MODELS.itemJammerButtonConfirm);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={body.scene} />
      <group
        scale={1.1}
        position={[-0.18, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnLeft.scene} />
      </group>
      <group
        scale={1.1}
        position={[0.02, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnRight.scene} />
      </group>
      <group
        scale={1.1}
        position={[0.22, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnForward.scene} />
      </group>
      <group
        scale={1.1}
        position={[0.42, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnConfirm.scene} />
      </group>
    </group>
  );
}
