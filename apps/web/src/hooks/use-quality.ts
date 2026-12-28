import { useDevice } from "./use-device";
import { QUALITY_PRESETS, type QualityPreset } from "@/lib/three/quality";

export function useQuality(): QualityPreset {
  const device = useDevice();
  return QUALITY_PRESETS[device.tier];
}
