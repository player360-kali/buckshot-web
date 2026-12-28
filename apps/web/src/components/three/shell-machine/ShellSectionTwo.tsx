import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Model } from "../Model";
import { MODELS } from "@/lib/three/models";
import { useShellTime } from "./context";
import {
  PLATE1_Z,
  PLATE2_Z,
  PLATE_T,
  SEC2_T,
  SEC2_Y,
  SUPPORT_T,
  SUPPORT_X,
  sampleNum,
} from "./tracks";

export function ShellSectionTwo() {
  const time = useShellTime();
  const secRef = useRef<Group>(null);
  const plate1Ref = useRef<Group>(null);
  const plate2Ref = useRef<Group>(null);
  const supportRef = useRef<Group>(null);

  useFrame(() => {
    const t = time.current;

    if (secRef.current) {
      secRef.current.position.set(-1.6, sampleNum(SEC2_T, SEC2_Y, t), 0);
    }
    if (plate1Ref.current) {
      plate1Ref.current.position.set(
        0.25,
        -0.3,
        sampleNum(PLATE_T, PLATE1_Z, t),
      );
    }
    if (plate2Ref.current) {
      plate2Ref.current.position.set(
        0.25,
        -0.3,
        sampleNum(PLATE_T, PLATE2_Z, t),
      );
    }
    if (supportRef.current) {
      supportRef.current.position.set(
        sampleNum(SUPPORT_T, SUPPORT_X, t),
        -0.38,
        0,
      );
    }
  });

  return (
    <group ref={secRef} position={[-1.6, -2.46276, 0]}>
      <Model path={MODELS.shellSectionTwo} position={[0, -0.379, 0]} />

      <group ref={plate1Ref} position={[0.25, -0.3, -0.302351]}>
        <Model path={MODELS.shellHorizontalPlate} />
      </group>
      <group ref={plate2Ref} position={[0.25, -0.3, 0.315388]}>
        <Model path={MODELS.shellHorizontalPlate} />
      </group>

      <group ref={supportRef} position={[-0.176811, -0.38, 0]}>
        <Model path={MODELS.shellBridgeSupport} />
      </group>
    </group>
  );
}
