import type { DeviceTier } from "./device";

export interface QualityPreset {
  dpr: number | [number, number];
  shadows: boolean;
  shadowMapSize: number;
  antialias: boolean;
  environmentIntensity: number;
}

export const QUALITY_PRESETS: Record<DeviceTier, QualityPreset> = {
  low: {
    dpr: 1,
    shadows: false,
    shadowMapSize: 512,
    antialias: false,
    environmentIntensity: 0.4,
  },
  medium: {
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    antialias: true,
    environmentIntensity: 0.6,
  },
  high: {
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    antialias: true,
    environmentIntensity: 0.8,
  },
};
