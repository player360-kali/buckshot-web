import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { type Group } from "three";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { TabletopShotgun } from "./TabletopShotgun";
import { ShellMachine } from "./shell-machine/ShellMachine";
import type { ShellType } from "@buckshot/types";

const BASE_Y = (Math.PI / 4) * 3;
const STEP_ANGLE = Math.PI / 2;

function easeSlotClunk(t: number): number {
  if (t >= 1) return 1;

  if (t < 0.78) {
    const p = t / 0.78;
    return 1.045 * p;
  }

  if (t < 0.91) {
    const p = (t - 0.78) / 0.13;
    return 1.045 - 0.055 * p;
  }

  const p = (t - 0.91) / 0.09;
  return 0.99 + 0.01 * p;
}

interface TableProps {
  speed?: number;
  step: number;
  isShotgunLocked?: boolean;
  shellTypes: readonly ShellType[];
  isShellMachineOpen?: boolean;
}

export function Table({
  speed = 160,
  step,
  isShotgunLocked = false,
  shellTypes,
  isShellMachineOpen = false,
}: TableProps) {
  const rotatorRef = useRef<Group | null>(null);
  const animRef = useRef({
    fromY: BASE_Y,
    toY: BASE_Y,
    elapsedMs: 0,
    active: false,
  });

  useEffect(() => {
    const rotator = rotatorRef.current;
    const targetY = BASE_Y + step * STEP_ANGLE;
    if (!rotator) return;

    animRef.current = {
      fromY: rotator.rotation.y,
      toY: targetY,
      elapsedMs: 0,
      active: speed > 0 && rotator.rotation.y !== targetY,
    };

    if (speed <= 0) {
      rotator.rotation.y = targetY;
    }
  }, [step, speed]);

  useFrame((_, delta) => {
    const rotator = rotatorRef.current;
    const anim = animRef.current;
    if (!rotator || !anim.active) return;

    anim.elapsedMs += Math.min(delta, 0.05) * 1000;
    const progress = Math.min(anim.elapsedMs / speed, 1);
    const eased = easeSlotClunk(progress);

    rotator.rotation.y = anim.fromY + (anim.toY - anim.fromY) * eased;

    if (progress >= 1) {
      rotator.rotation.y = anim.toY;
      anim.active = false;
    }
  });

  return (
    <>
      <Model path={MODELS.tableWood} position={[0, -1, 0]} />
      <Model path={MODELS.tableGreenMaterial} />

      <group ref={rotatorRef} rotation={[0, BASE_Y, 0]}>
        <Model path={MODELS.tableRotatorRing} rotation={[0, Math.PI / 4, 0]} />
        <Model path={MODELS.centralRotateSequence} />

        <TabletopShotgun lock={isShotgunLocked} />
        <ShellMachine shellTypes={shellTypes} open={isShellMachineOpen} />
      </group>
    </>
  );
}
