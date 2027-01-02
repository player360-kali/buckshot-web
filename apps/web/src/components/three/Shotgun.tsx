import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import type { Group } from "three";
import { MODELS } from "@/lib/three/models";
import { SCENE_SCALE } from "@/lib/three/layout";
import {
  useShotgunMotion,
  type ShotgunMotionOptions,
} from "@/hooks/use-shotgun-motion";
import { MODEL_YAW } from "@/lib/three/shotgun-pose";
import { MuzzleFlash } from "./MuzzleFlash";

const PARTS = [
  MODELS.shotgunBase,
  MODELS.shotgunWindow,
  MODELS.shotgunForsetock,
  MODELS.shotgunCutSegment,
] as const;

/** Pump stroke of the forestock, in model units along +X (toward the stock). */
const PUMP = { travel: 0.6, ms: 350 };

export interface ShotgunProps extends Partial<ShotgunMotionOptions> {
  /** Handsaw used: the barrel segment is gone. */
  sawed?: boolean;
  onClick?: (() => void) | undefined;
  /** Manual offset on top of the anchor. The animation never overwrites it. */
  position?: ThreeElements["group"]["position"];
  rotation?: ThreeElements["group"]["rotation"];
  scale?: ThreeElements["group"]["scale"];
}

/** The only shotgun in the scene: on the table, in hands, or first person. */
export function Shotgun({
  mode = "on-table",
  povSeat = "N",
  sawed = false,
  onClick,
  position,
  rotation,
  scale,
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

  const groupRef = useShotgunMotion({ ...motion, mode, povSeat });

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

  return (
    // Outer group: driven by the anchor every frame. Inner group: yours.
    <group
      ref={groupRef}
      onPointerDown={(event) => {
        if (mode !== "on-table" || !onClick || event.button !== 0) return;
        event.stopPropagation();
        onClick();
      }}
    >
      <group
        position={position ?? (motion.anchors ? [0, -0.15, 0] : [0, 0.1, 0])}
        rotation={
          rotation ??
          (motion.anchors ? [0, MODEL_YAW, 0] : [0, Math.PI / 2, 0])
        }
        scale={scale ?? (motion.anchors ? 1 : SCENE_SCALE)}
      >
        <primitive object={parts.base} />
        <primitive
          object={parts.window}
          position={[0.5, 0, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <group ref={pumpRef}>
          <primitive object={parts.forestock} position={[-2.75, -0.025, 0.1]} />
        </group>
        <primitive
          object={parts.cutSegment}
          visible={!sawed}
          position={[-4.9, 0, 0]}
        />
        <MuzzleFlash position={[-5.2, 0, 0]} force={firing} />
      </group>
    </group>
  );
}

PARTS.forEach((object) => useGLTF.preload(object));
