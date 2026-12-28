import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { Mesh, MeshBasicMaterial } from "three";
import { TEXTURES } from "@/lib/three/textures";

const REMOVE_DURATION_MS = 300;
const PING_DURATION_MS = 200;
const PING_AMPLITUDE = 0.35;

const FILLED_OPACITY = 1;
const EMPTY_OPACITY = 0.1;

type AnimKind = "removing" | "adding";

interface AnimState {
  kind: AnimKind;
  index: number;
  startMs: number;
}

export interface ChargeRowProps {
  hp: number;
  maxHp: number;
  width?: number;
  height?: number;
  gap?: number;
}

export function ChargeRow({
  hp,
  maxHp,
  width = 0.45,
  height = 0.8,
  gap = 0.5,
}: ChargeRowProps) {
  const chargeTex = useTexture(TEXTURES.charge);
  chargeTex.colorSpace = THREE.SRGBColorSpace;

  const meshRefs = useRef<(Mesh | null)[]>([]);
  const matRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const prevHpRef = useRef(hp);
  const animRef = useRef<AnimState | null>(null);

  useEffect(() => {
    if (prevHpRef.current === hp) return;

    const prev = animRef.current;
    if (prev) {
      const mesh = meshRefs.current[prev.index];
      const mat = matRefs.current[prev.index];
      if (mesh && mat) {
        mat.opacity = prev.kind === "removing" ? EMPTY_OPACITY : FILLED_OPACITY;
        mesh.scale.setScalar(1);
      }
    }

    const kind: AnimKind = hp < prevHpRef.current ? "removing" : "adding";
    const changedIndex = kind === "removing" ? prevHpRef.current - 1 : hp - 1;

    animRef.current = { kind, index: changedIndex, startMs: -1 };
    prevHpRef.current = hp;
  }, [hp]);

  useFrame((state) => {
    const anim = animRef.current;
    if (!anim) return;

    const mesh = meshRefs.current[anim.index];
    const mat = matRefs.current[anim.index];
    if (!mesh || !mat) return;

    const nowMs = state.clock.elapsedTime * 1000;

    if (anim.startMs < 0) {
      mat.opacity = anim.kind === "removing" ? FILLED_OPACITY : EMPTY_OPACITY;
      mesh.scale.setScalar(1);
      anim.startMs = nowMs;
    }

    const elapsed = nowMs - anim.startMs;

    if (anim.kind === "removing") {
      const t = Math.min(elapsed / REMOVE_DURATION_MS, 1);
      mat.opacity = FILLED_OPACITY - (FILLED_OPACITY - EMPTY_OPACITY) * t;
      if (t >= 1) {
        mat.opacity = EMPTY_OPACITY;
        animRef.current = null;
      }
    } else {
      const t = Math.min(elapsed / PING_DURATION_MS, 1);
      const fadeT = Math.min(t * 3, 1);
      setTimeout(() => {
        mat.opacity = EMPTY_OPACITY + (FILLED_OPACITY - EMPTY_OPACITY) * fadeT;
      }, 200);
      if (t >= 1) {
        mat.opacity = FILLED_OPACITY;
        mesh.scale.setScalar(1);
        animRef.current = null;
      }
    }
  });

  const totalWidth = (maxHp - 1) * gap;
  const startX = -totalWidth / 2;

  return (
    <group>
      {Array.from({ length: maxHp }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
          position={[startX + i * gap, 0, 0]}
        >
          <planeGeometry args={[width, height]} />
          <meshBasicMaterial
            ref={(el) => {
              matRefs.current[i] = el;
            }}
            map={chargeTex}
            transparent
            depthWrite={false}
            toneMapped={false}
            side={THREE.DoubleSide}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
            opacity={i < hp ? FILLED_OPACITY : EMPTY_OPACITY}
          />
        </mesh>
      ))}
    </group>
  );
}
