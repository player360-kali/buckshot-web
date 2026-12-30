import { Grid } from "@react-three/drei";
import { Model } from "./Model";
import { MODELS } from "@/lib/three/models";
import {
  SCENE_SCALE,
  SEATS,
  SEAT_ORDER,
  CAMERA_TARGET,
  type SeatId,
  briefcaseTransformForSeat,
} from "@/lib/three/layout";
import { Table } from "./Table";
import { HealthCounter } from "./HealthCounter";
import { PlayerMonitor } from "./PlayerMonitor";
import { TableLights } from "./TableLights";
import type { ShellType } from "@buckshot/types";
import { CharacterHead } from "./CharacterHead";
import { Briefcase } from "./items/Briefcase";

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
  isShotgunLocked?: boolean;
  isBriefcaseOpen?: boolean;
  currentSeat?: SeatId;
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
  isShotgunLocked = false,
  isBriefcaseOpen = false,
  currentSeat,
}: GameSceneContentProps) {
  const activeSeatSet = new Set(players.map((p) => p.seat));
  const turnProp: "left" | "right" = turnDirection === "ccw" ? "left" : "right";

  return (
    <group>
      <Model path={MODELS.main} scale={SCENE_SCALE} />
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
        return (
          <CharacterHead
            key={`char-${player.seat}`}
            seat={player.seat}
            isCurrent={player.isCurrent}
          />
        );
      })}

      <group scale={SCENE_SCALE}>
        <Table
          step={-2}
          speed={800}
          shellTypes={shellTypes}
          isShotgunLocked={isShotgunLocked}
          isShellMachineOpen={isShellMachineOpen}
        />

        <TableLights turn={turnProp} hasWin={hasWin} />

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

        {players.map((p) => {
          if (p.hp === 0) return null;
          const briefcaseSeat: SeatId =
            currentSeat && activeSeatSet.has(currentSeat)
              ? currentSeat
              : (p.seat ?? "N");
          const briefcaseT = briefcaseTransformForSeat(briefcaseSeat);
          return (
            <Briefcase
              key={p.seat}
              open={isBriefcaseOpen}
              position={briefcaseT.position}
              rotation={briefcaseT.rotation}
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
