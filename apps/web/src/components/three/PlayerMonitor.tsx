import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import { ChargeRow } from "./ChargeRow";
import {
  monitorCounterTransform,
  MONITOR_CHARGER,
  type SeatId,
} from "@/lib/three/layout";

// Monitor is smaller than the health counter — scale charges down proportionally.
const MONITOR_CHARGE_WIDTH = 0.32;
const MONITOR_CHARGE_HEIGHT = 0.58;
const MONITOR_CHARGE_GAP = 0.36;

interface PlayerMonitorProps {
  hp: number;
  maxHp: number;
  seat: SeatId;
  active: boolean;
}

export function PlayerMonitor({ hp, maxHp, seat, active }: PlayerMonitorProps) {
  const t = monitorCounterTransform(seat);
  return (
    <group position={t.position} rotation={[0, t.rotationY, 0]}>
      <Model path={MODELS.ownMonitor} />
      <group
        position={MONITOR_CHARGER}
        rotation={[Math.PI / 2, 0, -Math.PI / 2]}
      >
        {active && (
          <ChargeRow
            hp={hp}
            maxHp={maxHp}
            width={MONITOR_CHARGE_WIDTH}
            height={MONITOR_CHARGE_HEIGHT}
            gap={MONITOR_CHARGE_GAP}
          />
        )}
      </group>
    </group>
  );
}
