import { useMemo } from "react";
import { detectDevice, type DeviceInfo } from "@/lib/three/device";

export function useDevice(): DeviceInfo {
  return useMemo(() => detectDevice(), []);
}
