import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Model } from "../Model";
import { MODELS } from "@/lib/three/models";
import { useShellTime } from "./context";
import { LIDS_T, LIDS_Z, sampleNum } from "./tracks";

export function ShellLids() {
  const time = useShellTime();
  const ref = useRef<Group>(null);

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const zRaw = sampleNum(LIDS_T, LIDS_Z, time.current);
    const p = zRaw / 1.5708;
    g.rotation.set(p * (Math.PI / 4), Math.PI, 0);
  });

  return (
    <group
      ref={ref}
      position={[0.086, -5.882, -0.834]}
      rotation={[0, Math.PI, 0]}
    >
      <Model path={MODELS.shellLids} />
    </group>
  );
}
