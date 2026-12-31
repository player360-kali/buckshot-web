import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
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
  const leftRef = useRef<Group>(null);
  const rightRef = useRef<Group>(null);
  const forwardRef = useRef<Group>(null);
  const confirmRef = useRef<Group>(null);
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

  useFrame((_, delta) => {
    const active = state === "active";
    const buttons = [
      { ref: leftRef, amount: active ? 0.9 : 1 },
      { ref: rightRef, amount: active ? 0.9 : 1 },
      { ref: forwardRef, amount: active ? 0.9 : 1 },
      { ref: confirmRef, amount: active ? 0.85 : 1 },
    ];
    for (const button of buttons) {
      const group = button.ref.current;
      if (!group) continue;
      const target = 1.1 * button.amount;
      group.scale.x += (target - group.scale.x) * delta * 16;
      group.scale.y += (target - group.scale.y) * delta * 16;
      group.scale.z += (target - group.scale.z) * delta * 16;
    }
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={bodyScene} />
      <group
        ref={leftRef}
        scale={1.1}
        position={[-0.18, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnLeftScene} />
      </group>
      <group
        ref={rightRef}
        scale={1.1}
        position={[0.02, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnRightScene} />
      </group>
      <group
        ref={forwardRef}
        scale={1.1}
        position={[0.22, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnForwardScene} />
      </group>
      <group
        ref={confirmRef}
        scale={1.1}
        position={[0.42, JAMMER_TOP_Y + 0.06, JAMMER_BOTTOM_X]}
      >
        <primitive object={btnConfirmScene} />
      </group>
    </group>
  );
}
