import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Material, Mesh, Object3D } from "three";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";

const IDLE_SPIN_SPEED = 0.5; // rad/s
const DIRECTION_PAUSE_MS = 900; // pause on direction change

const WIN_BLINK_SPEED = 4;
const WIN_BLINK_MIN = 0.15;
const WIN_BLINK_MAX = 1;

interface TableLightsProps {
  turn: "left" | "right";
  hasWin: boolean;
}

function collectMaterials(root: Object3D): Material[] {
  const materials: Material[] = [];
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => m.clone());
      materials.push(...mesh.material);
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
      materials.push(mesh.material);
    }
  });
  return materials;
}

type TurnMode = "spinning" | "pausing";

export function TableLights({ turn, hasWin }: TableLightsProps) {
  const groupRef = useRef<Group | null>(null);
  const materialsRef = useRef<Material[]>([]);
  const winStartRef = useRef<number | null>(null);

  // Turn-mode state machine
  const turnModeRef = useRef<TurnMode>("spinning");
  const pauseElapsedRef = useRef(0);
  const prevTurnRef = useRef<"left" | "right">(turn);

  // Collect materials once on mount
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const materials = collectMaterials(group);
    for (const mat of materials) {
      mat.transparent = true;
      mat.needsUpdate = true;
    }
    materialsRef.current = materials;
  }, []);

  // Direction change → pause
  useEffect(() => {
    if (prevTurnRef.current === turn) return;
    prevTurnRef.current = turn;
    turnModeRef.current = "pausing";
    pauseElapsedRef.current = 0;
  }, [turn]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group || materialsRef.current.length === 0) return;

    const dt = Math.min(delta, 0.05);

    if (hasWin) {
      if (winStartRef.current === null) {
        winStartRef.current = state.clock.elapsedTime;
      }
      group.rotation.set(0, 0, 0);
      const elapsed = state.clock.elapsedTime - winStartRef.current;
      const phase = (elapsed * WIN_BLINK_SPEED) % 1;
      const blink = phase < 0.5 ? 1 : 0;
      const opacity = WIN_BLINK_MIN + (WIN_BLINK_MAX - WIN_BLINK_MIN) * blink;
      for (const mat of materialsRef.current) mat.opacity = opacity;

      turnModeRef.current = "spinning";
      pauseElapsedRef.current = 0;
      return;
    }

    winStartRef.current = null;

    for (const mat of materialsRef.current) mat.opacity = 1;

    if (turnModeRef.current === "pausing") {
      pauseElapsedRef.current += dt * 1000;
      if (pauseElapsedRef.current >= DIRECTION_PAUSE_MS) {
        turnModeRef.current = "spinning";
        pauseElapsedRef.current = 0;
      }
      return;
    }

    group.rotation.y += dt * IDLE_SPIN_SPEED * (turn === "right" ? 1 : -1);
  });

  return (
    <group ref={groupRef}>
      <Model path={MODELS.winnerLight} />
    </group>
  );
}
