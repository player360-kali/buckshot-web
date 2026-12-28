import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Model } from "../Model";
import { MODELS } from "@/lib/three/models";
import { useShellTime } from "./context";
import {
  BRIDGE_POS_T,
  BRIDGE_POS_Y,
  BRIDGE_ROT_T,
  BRIDGE_ROT_Z,
  MAIN_T,
  MAIN_X,
  MAIN_Y,
  POLES_T,
  POLES_X,
  SEC1_T,
  SEC1_Y,
  sampleNum,
} from "./tracks";

export function ShellSectionOne() {
  const time = useShellTime();
  const secRef = useRef<Group>(null);
  const bridgeRef = useRef<Group>(null);
  const carrierRef = useRef<Group>(null);
  const polesRef = useRef<Group>(null);

  useFrame(() => {
    const t = time.current;

    if (secRef.current) {
      secRef.current.position.set(1.414, sampleNum(SEC1_T, SEC1_Y, t), 0);
    }
    if (bridgeRef.current) {
      bridgeRef.current.position.set(
        -0.594586,
        sampleNum(BRIDGE_POS_T, BRIDGE_POS_Y, t),
        0.00124,
      );
      bridgeRef.current.rotation.set(
        Math.PI,
        Math.PI,
        sampleNum(BRIDGE_ROT_T, BRIDGE_ROT_Z, t),
      );
    }
    if (carrierRef.current) {
      carrierRef.current.position.set(sampleNum(MAIN_T, MAIN_X, t), MAIN_Y, 0);
    }
    if (polesRef.current) {
      polesRef.current.position.set(sampleNum(POLES_T, POLES_X, t), 0.1, 0);
    }
  });

  return (
    <group ref={secRef} position={[1.414, -2.92475, 0]}>
      <Model path={MODELS.shellSectionOne} />

      <group
        ref={bridgeRef}
        position={[-0.594586, 0.608975, 0.00124]}
        rotation={[Math.PI, Math.PI, 0]}
      >
        <Model path={MODELS.shellSectionBridge} />
      </group>

      <group ref={carrierRef} position={[-0.099944, MAIN_Y, 0]}>
        <Model path={MODELS.shellCarrierMain} />
        <group ref={polesRef} position={[0.9634, 0.1, 0]}>
          <Model path={MODELS.shellCarrierPoles} />
        </group>
      </group>
    </group>
  );
}
