import type { PublicEvent } from "@buckshot/types";
import type { AnimationStep } from "./types";
import { SHOOT_SELF_SEQUENCE, SHOOT_OPPONENT_SEQUENCE } from "./sequences";

function getBoolean(
  data: Record<string, unknown>,
  key: string,
): boolean | null {
  const v = data[key];
  return typeof v === "boolean" ? v : null;
}

function getString(data: Record<string, unknown>, key: string): string | null {
  const v = data[key];
  return typeof v === "string" ? v : null;
}

export function mapEventsToSteps(
  events: readonly PublicEvent[],
): AnimationStep[] {
  const steps: AnimationStep[] = [];

  for (const ev of events) {
    if (ev.type === "shot") {
      const isSelf = getBoolean(ev.data, "isSelfShot") ?? false;
      const shell = getString(ev.data, "shellType");
      const seq = isSelf ? SHOOT_SELF_SEQUENCE : SHOOT_OPPONENT_SEQUENCE;
      steps.push(...seq);
      if (shell === "live") {
        steps.push({ id: "muzzle", name: "vfx:muzzle-flash", duration: 0.1 });
      }
    }
  }

  return steps;
}
