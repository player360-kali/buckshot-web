import { useGLTF } from "@react-three/drei";
import { MODELS } from "@/lib/three/models";
import { useMemo } from "react";

export interface JammerItemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  state?: "idle" | "active";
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

  const bodyScene = useMemo(() => body.scene.clone(true), [body.scene]);
  const btnLeftScene = useMemo(
    () => btnLeft.scene.clone(true),
    [btnLeft.scene],
  );
  const btnRightScene = useMemo(
    () => btnRight.scene.clone(true),
    [btnRight.scene],
  );
  const btnForwardScene = useMemo(
    () => btnForward.scene.clone(true),
    [btnForward.scene],
  );
  const btnConfirmScene = useMemo(
    () => btnConfirm.scene.clone(true),
    [btnConfirm.scene],
  );

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <group
        scale={1.1}
        position={[-0.18, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnLeftScene} />
      </group>
      <group
        scale={1.1}
        position={[0.02, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnRightScene} />
      </group>
      <group
        scale={1.1}
        position={[0.22, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnForwardScene} />
      </group>
      <group
        scale={1.1}
        position={[0.42, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnConfirmScene} />
      </group>
    </group>
  );
}
