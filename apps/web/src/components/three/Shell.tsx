import { useGLTF } from "@react-three/drei";
import { useMemo, useRef } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import type { Group } from "three";
import type { ShellType } from "@buckshot/types";
import { MODELS } from "@/lib/three/models";

export type ShellProps = ThreeElements["group"] & {
  /** Shell varianti: 'live' (red) yoki 'blank' (blue). */
  type: ShellType;
  /**
   * Eject animatsiyasini triggerlash uchun bu qiymatni oshiring.
   * 0 (default) = eject yo'q — shell rest holatida qoladi.
   */
  ejectTrigger?: number;
};

/**
 * Yakka shotgun shell. `type`ga qarab red yoki blue variantni ko'rsatadi.
 * Standard Model props (position, rotation, scale, ...) qabul qiladi —
 * reload va magnifier jarayonida erkin joylashtirish mumkin.
 *
 * Ichki struktura:
 *   <group {...props}>        ← tashqi transform (parent beradi)
 *     <group ref={innerRef}>  ← eject offset (local)
 *       <primitive object={cloned} />
 *     </group>
 *   </group>
 */
export function Shell({ type, ejectTrigger = 0, ...props }: ShellProps) {
  // Both paths are loaded via useGLTF cache — safe to call unconditionally.
  // React hooks qoidasi: hook'lar shartsiz chaqiriladi.
  const redGLTF = useGLTF(MODELS.redShell);
  const blueGLTF = useGLTF(MODELS.blueShell);
  const sourceScene = type === "live" ? redGLTF.scene : blueGLTF.scene;

  // Per-instance clone — bir nechta Shell bir xil path ishlatsa, klonlash shart.
  const cloned = useMemo(() => sourceScene.clone(true), [sourceScene]);

  const innerRef = useRef<Group>(null);
  const t = useRef(0);
  const lastTrigger = useRef(0);
  const active = useRef(false);

  useFrame((_, delta) => {
    const g = innerRef.current;
    if (!g) return;

    if (ejectTrigger !== lastTrigger.current) {
      lastTrigger.current = ejectTrigger;
      t.current = 0;
      active.current = true;
    }

    if (active.current) {
      t.current = Math.min(1, t.current + delta * 3);
      g.position.set(
        t.current * 1.2,
        Math.sin(t.current * Math.PI) * 0.6,
        -t.current * 0.5,
      );
      g.rotation.z = t.current * Math.PI * 2;
      if (t.current >= 1) {
        active.current = false;
      }
    } else {
      g.position.set(0, 0, 0);
      g.rotation.z = 0;
    }
  });

  return (
    <group {...props}>
      <group ref={innerRef}>
        <primitive object={cloned} />
      </group>
    </group>
  );
}
