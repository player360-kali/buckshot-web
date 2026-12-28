import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { ShellType } from "@buckshot/types";
import { ShellTimeContext } from "./context";
import { SHELL_DURATION } from "./tracks";
import { ShellLids } from "./ShellLids";
import { ShellSectionOne } from "./ShellSectionOne";
import { ShellSectionTwo } from "./ShellSectionTwo";
import { ShellChain } from "./ShellChain";

const DEFAULT_SHELL_TYPES: readonly ShellType[] = [
  "live",
  "blank",
  "live",
  "blank",
  "live",
  "blank",
  "live",
  "blank",
  "live",
  "blank",
];

export interface ShellMachineProps {
  open?: boolean;
  shellTypes?: readonly ShellType[];
}

export function ShellMachine({
  open = false,
  shellTypes = DEFAULT_SHELL_TYPES,
}: ShellMachineProps) {
  const timeRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (open) timeRef.current = Math.min(timeRef.current + dt, SHELL_DURATION);
    else timeRef.current = Math.max(timeRef.current - dt, 0);
  }, -1);

  return (
    <ShellTimeContext.Provider value={timeRef}>
      <group position={[0, 0.85, 0.065]} rotation={[0, (Math.PI / 4) * 3, 0]}>
        <ShellLids />
        <ShellSectionOne />
        <ShellChain shellTypes={shellTypes} />
        <ShellSectionTwo />
      </group>
    </ShellTimeContext.Provider>
  );
}
