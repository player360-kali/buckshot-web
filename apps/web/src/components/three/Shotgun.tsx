import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import {
  useShotgunMotion,
  type ShotgunMotionOptions,
} from "@/hooks/use-shotgun-motion";
import { MuzzleFlash } from "./MuzzleFlash";
import { easeOutCubic } from "@/lib/three/animations/timeline";

const PARTS = [
  MODELS.shotgunBase,
  MODELS.shotgunWindow,
  MODELS.shotgunForsetock,
  MODELS.shotgunCutSegment,
] as const;

const ARMS = [MODELS.rotatorArmBase, MODELS.rotatorArmPivot];

/** Pump stroke of the forestock, in model units along +X (toward the stock). */
const PUMP = { travel: 0.6, ms: 350 };

const BASE_Y = (Math.PI / 4) * 3;

const LOCK_DURATION_MS = 300;
const LOCKED_Z = -Math.PI / 2;
const UNLOCKED_Z = 0;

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

export interface ShotgunProps extends Partial<ShotgunMotionOptions> {
  /** Handsaw used: the barrel segment is gone. */
  sawed?: boolean;
  onClick?: (() => void) | undefined;
}

interface ArmAnimState {
  fromZ: number;
  toZ: number;
  elapsedMs: number;
  active: boolean;
}

/** The only shotgun in the scene: on the table, in hands, or first person. */
export function Shotgun({
  mode = "on-table",
  locked = false,
  povSeat = "N",
  tableStep = -2,
  sawed = false,
  onClick,
  ...motion
}: ShotgunProps) {
  const [base, window_, forestock, cutSegment] = useGLTF([...PARTS]);

  const parts = useMemo(
    () => ({
      base: base!.scene.clone(),
      window: window_!.scene.clone(),
      forestock: forestock!.scene.clone(),
      cutSegment: cutSegment!.scene.clone(),
    }),
    [base, window_, forestock, cutSegment],
  );

  const [armBase, armPivot] = useGLTF([...ARMS]);

  const arms = useMemo(
    () => ({
      rotatorArmBase: armBase!.scene.clone(),
      rotatorArmPivot: armPivot!.scene.clone(),
    }),
    [base, window_, forestock, cutSegment],
  );

  const { groupRef, position, scale } = useShotgunMotion({
    ...motion,
    mode,
    locked,
    povSeat,
    tableStep,
  });

  // Rack the gun when it is picked up and after every shot.
  const pumpRef = useRef<Group>(null);
  const pumpElapsed = useRef(PUMP.ms);
  const previous = useRef({ mode, firing: false });
  const firing = motion.firing ?? false;
  useEffect(() => {
    const pickedUp =
      previous.current.mode === "on-table" && mode !== "on-table";
    const shotEnded = previous.current.firing && !firing;
    if (pickedUp || shotEnded) pumpElapsed.current = 0;
    previous.current = { mode, firing };
  }, [mode, firing]);

  useFrame((_, delta) => {
    pumpElapsed.current = Math.min(PUMP.ms, pumpElapsed.current + delta * 1000);
    const phase = pumpElapsed.current / PUMP.ms;
    if (pumpRef.current) {
      pumpRef.current.position.x = Math.sin(phase * Math.PI) * PUMP.travel;
    }
  });

  const pivotRef1 = useRef<Group | null>(null);
  const pivotRef2 = useRef<Group | null>(null);

  useLockAnim(pivotRef1, locked);
  useLockAnim(pivotRef2, locked);

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      onPointerDown={(event) => {
        if (mode !== "on-table" || !onClick || event.button !== 0) return;
        event.stopPropagation();
        onClick();
      }}
    >
      <primitive object={parts.base} />
      <primitive object={parts.window} />
      <group ref={pumpRef}>
        <primitive object={parts.forestock} position={[-2.75, 0, 0.1]} />
      </group>
      <primitive
        object={parts.cutSegment}
        visible={!sawed}
        position={[-4.9, 0, 0]}
      />
      <MuzzleFlash position={[-5.2, 0, 0]} force={firing} />

      <group position={[2, 0.68, -2.4]}>
        <group ref={pivotRef1} rotation={[0, BASE_Y, UNLOCKED_Z]}>
          <primitive object={arms.rotatorArmPivot} />
        </group>
        <primitive object={arms.rotatorArmBase} />
      </group>

      <group position={[-2, 0.68, 2.4]}>
        <group
          ref={pivotRef2}
          rotation={[0, -BASE_Y + Math.PI / 2.8, UNLOCKED_Z]}
        >
          <primitive object={arms.rotatorArmPivot} />
        </group>
        <primitive object={arms.rotatorArmBase} rotation={[0, 2, 0]} />
      </group>
    </group>
  );
}

PARTS.forEach((object) => useGLTF.preload(object));
