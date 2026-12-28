import { Grid } from "@react-three/drei";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import {
  SCENE_SCALE,
  SEATS,
  SEAT_ORDER,
  CAMERA_TARGET,
  type SeatId,
} from "@/lib/three/layout";
import { Table } from "./Table";
import { HealthCounter } from "./HealthCounter";
import { PlayerMonitor } from "./PlayerMonitor";
import { TableLights } from "./TableLights";
import { ShellMachine } from "./shell-machine/ShellMachine";
import type { ShellType } from "@buckshot/types";

export interface ScenePlayer {
  seat: SeatId;
  hp: number;
  maxHp: number;
  isCurrent: boolean;
}

export interface GameSceneContentProps {
  povSeat?: SeatId;
  players: readonly ScenePlayer[];
  turnDirection?: "cw" | "ccw";
  hasWin?: boolean;
  isShellMachineOpen?: boolean;
  shellTypes?: readonly ShellType[];
  showDebug?: boolean;
  showGrid?: boolean;
}

const MVP_SHELL_TYPES: readonly ShellType[] = [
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

export function GameSceneContent({
  povSeat,
  players,
  turnDirection = "cw",
  hasWin = false,
  shellTypes = MVP_SHELL_TYPES,
  showDebug = false,
  showGrid = false,
  isShellMachineOpen = false,
}: GameSceneContentProps) {
  const activeSeatSet = new Set(players.map((p) => p.seat));
  const turnProp: "left" | "right" = turnDirection === "ccw" ? "left" : "right";

  return (
    <group>
      {showGrid && (
        <Grid
          args={[10, 10]}
          cellSize={0.5}
          cellColor="#1a1a1a"
          sectionColor="#333"
          fadeDistance={10}
        />
      )}
      {showDebug && (
        <>
          {SEAT_ORDER.map((id) => (
            <mesh key={id} position={SEATS[id].position}>
              <sphereGeometry args={[0.04]} />
              <meshBasicMaterial color="#ff6c00" />
            </mesh>
          ))}
          <mesh position={CAMERA_TARGET}>
            <sphereGeometry args={[0.05]} />
            <meshBasicMaterial color="#00ff88" />
          </mesh>
        </>
      )}

      {/* Characters — floating heads. POV player's own head is hidden. */}
      {players.map((player) => {
        if (player.seat === povSeat) return null;
        const s = SEATS[player.seat];
        return (
          <group
            key={`char-${player.seat}`}
            position={s.position}
            rotation={[0, s.rotationY, 0]}
            scale={SCENE_SCALE * 3}
          >
            <Model path={MODELS[player.seat]} />
            {/* Current-turn indicator: small yellow sphere floating above head */}
            {player.isCurrent && (
              <mesh position={[0, 1.5, 0]}>
                <sphereGeometry args={[0.18]} />
                <meshBasicMaterial color="#ffcc44" />
              </mesh>
            )}
          </group>
        );
      })}

      <group scale={SCENE_SCALE}>
        <Table speed={800} step={-2} />
        <TableLights turn={turnProp} hasWin={hasWin} />
        <ShellMachine shellTypes={shellTypes} open={isShellMachineOpen} />

        {SEAT_ORDER.map((seat) => {
          const player = players.find((p) => p.seat === seat);
          const isActive = activeSeatSet.has(seat);
          return (
            <HealthCounter
              key={`hc-${seat}`}
              seat={seat}
              hp={player?.hp ?? 0}
              maxHp={player?.maxHp ?? 0}
              active={isActive}
            />
          );
        })}

        {SEAT_ORDER.map((seat) => {
          const player = players.find((p) => p.seat === seat);
          const isActive = activeSeatSet.has(seat);
          return (
            <PlayerMonitor
              key={`mon-${seat}`}
              seat={seat}
              hp={player?.hp ?? 0}
              maxHp={player?.maxHp ?? 0}
              active={isActive}
            />
          );
        })}
      </group>
    </group>
  );
}
