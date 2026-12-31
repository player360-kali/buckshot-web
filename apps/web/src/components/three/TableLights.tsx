import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Material, Mesh, Object3D, Group } from "three";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { SEATS, type SeatId } from "@/lib/three/layout";

const TURN_MOVE_MS = 400;
const DIRECTION_PAUSE_MS = 900;
const WIN_BLINK_SPEED = 4;
const WIN_BLINK_MIN = 0.15;
const WIN_BLINK_MAX = 1;

interface TableLightsProps {
  turn: "left" | "right";
  currentSeat: SeatId;
  hasWin: boolean;
}

interface MoveState {
  from: number;
  to: number;
  elapsed: number;
  pauseMs: number;
}

function collectMaterials(root: Object3D): Material[] {
  const materials: Material[] = [];
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((material) => material.clone());
      materials.push(...mesh.material);
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
      materials.push(mesh.material);
    }
  });
  return materials;
}

function shortestAngleDelta(from: number, to: number): number {
  const fullTurn = Math.PI * 2;
  return (((to - from + Math.PI) % fullTurn) + fullTurn) % fullTurn - Math.PI;
}

export function TableLights({ turn, currentSeat, hasWin }: TableLightsProps) {
  const groupRef = useRef<Group | null>(null);
  const materialsRef = useRef<Material[]>([]);
  const winStartRef = useRef<number | null>(null);
  const previousSeatRef = useRef<SeatId | null>(null);
  const previousTurnRef = useRef(turn);
  const moveRef = useRef<MoveState>({ from: 0, to: 0, elapsed: TURN_MOVE_MS, pauseMs: 0 });

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    materialsRef.current = collectMaterials(group);
    for (const material of materialsRef.current) {
      material.transparent = true;
      material.needsUpdate = true;
    }
    const target = SEATS[currentSeat].rotationY + Math.PI;
    group.rotation.y = target;
    moveRef.current = { from: target, to: target, elapsed: TURN_MOVE_MS, pauseMs: 0 };
    previousSeatRef.current = currentSeat;
    previousTurnRef.current = turn;
  }, []);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const seatChanged = previousSeatRef.current !== currentSeat;
    const directionChanged = previousTurnRef.current !== turn;
    if (!seatChanged && !directionChanged) return;
    const from = group.rotation.y;
    const target = from + shortestAngleDelta(from, SEATS[currentSeat].rotationY + Math.PI);
    moveRef.current = {
      from,
      to: target,
      elapsed: 0,
      pauseMs: directionChanged ? DIRECTION_PAUSE_MS : 0,
    };
    previousSeatRef.current = currentSeat;
    previousTurnRef.current = turn;
  }, [currentSeat, turn]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group || materialsRef.current.length === 0) return;
    const dtMs = Math.min(delta, 0.05) * 1000;

    if (hasWin) {
      if (winStartRef.current === null) winStartRef.current = state.clock.elapsedTime;
      const elapsed = state.clock.elapsedTime - winStartRef.current;
      const phase = (elapsed * WIN_BLINK_SPEED) % 1;
      const blink = phase < 0.5 ? 1 : 0;
      const opacity = WIN_BLINK_MIN + (WIN_BLINK_MAX - WIN_BLINK_MIN) * blink;
      for (const material of materialsRef.current) material.opacity = opacity;
      return;
    }

    winStartRef.current = null;
    for (const material of materialsRef.current) material.opacity = 1;
    const move = moveRef.current;
    if (move.pauseMs > 0) {
      move.pauseMs = Math.max(0, move.pauseMs - dtMs);
      return;
    }
    if (move.elapsed >= TURN_MOVE_MS) return;
    move.elapsed = Math.min(TURN_MOVE_MS, move.elapsed + dtMs);
    const t = move.elapsed / TURN_MOVE_MS;
    const eased = 1 - Math.pow(1 - t, 3);
    group.rotation.y = move.from + (move.to - move.from) * eased;
  });

  return (
    <group ref={groupRef}>
      <Model path={MODELS.winnerLight} />
    </group>
  );
}
