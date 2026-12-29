import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { Model } from "./Model";

const BASE_Y = (Math.PI / 4) * 3;

const LOCK_DURATION_MS = 300;
const LOCKED_Z = -Math.PI / 2;
const UNLOCKED_Z = 0;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

interface ArmAnimState {
  fromZ: number;
  toZ: number;
  elapsedMs: number;
  active: boolean;
}

function useLockAnim(ref: React.RefObject<Group | null>, lock: boolean) {
  const animRef = useRef<ArmAnimState>({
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

export const TabletopShotgun = ({ lock }: { lock: boolean }) => {
  const pivotRef1 = useRef<Group | null>(null);
  const pivotRef2 = useRef<Group | null>(null);

  useLockAnim(pivotRef1, lock);
  useLockAnim(pivotRef2, lock);

  return (
    <group rotation={[0, Math.PI / 4, 0]}>
      <Model path={MODELS.shotgunTabletop} />

      <group position={[2, 0.68, -2.4]}>
        <group ref={pivotRef1} rotation={[0, BASE_Y, UNLOCKED_Z]}>
          <Model path={MODELS.rotatorArmPivot} />
        </group>
        <Model path={MODELS.rotatorArmBase} />
      </group>

      <group position={[-2, 0.68, 2.4]}>
        <group
          ref={pivotRef2}
          rotation={[0, -BASE_Y + Math.PI / 2.8, UNLOCKED_Z]}
        >
          <Model path={MODELS.rotatorArmPivot} />
        </group>
        <Model path={MODELS.rotatorArmBase} rotation={[0, 2, 0]} />
      </group>
    </group>
  );
};
