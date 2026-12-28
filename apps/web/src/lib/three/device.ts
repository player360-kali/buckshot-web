export type DeviceTier = "low" | "medium" | "high";

export interface DeviceInfo {
  tier: DeviceTier;
  isMobile: boolean;
  isTouch: boolean;
  cores: number;
}

function detectMobile(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|BlackBerry|Opera Mini|IEMobile/i.test(
    ua,
  );
}

export function detectDevice(): DeviceInfo {
  const ua = navigator.userAgent;
  const isMobile = detectMobile(ua);
  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  const cores = navigator.hardwareConcurrency ?? 2;

  let tier: DeviceTier;
  if (isMobile) {
    if (cores <= 4) tier = "low";
    else if (cores <= 6) tier = "medium";
    else tier = "high";
  } else {
    if (cores <= 2) tier = "low";
    else if (cores <= 4) tier = "medium";
    else tier = "high";
  }

  return { tier, isMobile, isTouch, cores };
}
