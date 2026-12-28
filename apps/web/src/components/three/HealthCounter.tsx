import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import {
  HEALTH_COUNTER_CHARGER,
  healthCounterTransform,
  type SeatId,
} from "@/lib/three/layout";
import { ChargeRow } from "./ChargeRow";

interface HealthCounterProps {
  seat: SeatId;
  hp: number;
  maxHp: number;
  active: boolean;
}

export function HealthCounter({ seat, hp, maxHp, active }: HealthCounterProps) {
  const t = healthCounterTransform(seat);
  return (
    <group position={t.position} rotation={[0, t.rotationY, 0]}>
      <Model path={MODELS.healthCounter} />
      <group position={HEALTH_COUNTER_CHARGER} rotation={[-0.31, 0, 0]}>
        {active && <ChargeRow hp={hp} maxHp={maxHp} />}
      </group>
    </group>
  );
}
