import { useEffect, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { easeOutCubic } from "@/lib/three/animations/timeline";
import { Model } from "./Model";

const BASE_Y = (Math.PI / 4) * 3;

const LOCK_DURATION_MS = 300;
const LOCKED_Z = -Math.PI / 2;
const UNLOCKED_Z = 0;

function useLockAnim(ref: RefObject<Group | null>, lock: boolean) {
  const animRef = useRef({
    fromZ: UNLOCKED_Z,
    toZ: UNLOCKED_Z,
    elapsedMs: 0,
    active: false,
  });

  useEffect(() => {
    const targetZ = lock ? LOCKED_Z : UNLOCKED_Z;
    const currentZ = ref.current?.rotation.z ?? targetZ;

    animRef.current = {
      fromZ: currentZ,
      toZ: targetZ,
      elapsedMs: 0,
      active: currentZ !== targetZ,
    };
  }, [lock, ref]);

  useFrame((_, delta) => {
    const group = ref.current;
    const anim = animRef.current;
    if (!group || !anim.active) return;

    anim.elapsedMs += Math.min(delta, 0.05) * 1000;
    const t = Math.min(anim.elapsedMs / LOCK_DURATION_MS, 1);
    const eased = easeOutCubic(t);

    group.rotation.z = anim.fromZ + (anim.toZ - anim.fromZ) * eased;

    if (t >= 1) {
      group.rotation.z = anim.toZ;
      anim.active = false;
    }
  });
}

/** The two clamps on the table's rotator. */
export function RotatorArms({ locked }: { locked: boolean }) {
  const pivotRef1 = useRef<Group>(null);
  const pivotRef2 = useRef<Group>(null);

  useLockAnim(pivotRef1, locked);
  useLockAnim(pivotRef2, locked);

  return (
    <>
      <group position={[2, 0.8, -2.6]}>
        <group ref={pivotRef1} rotation={[0, BASE_Y, UNLOCKED_Z]}>
          <Model path={MODELS.rotatorArmPivot} />
        </group>
        <Model path={MODELS.rotatorArmBase} />
      </group>

      <group position={[-2, 0.8, 2.2]}>
        <group
          ref={pivotRef2}
          rotation={[0, -BASE_Y + Math.PI / 2.8, UNLOCKED_Z]}
        >
          <Model path={MODELS.rotatorArmPivot} />
        </group>
        <Model path={MODELS.rotatorArmBase} rotation={[0, 2, 0]} />
      </group>
    </>
  );
}
