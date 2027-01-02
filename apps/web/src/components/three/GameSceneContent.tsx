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
import { Shotgun } from "./Shotgun";
import type { Item, ItemType, ShellType } from "@buckshot/types";
import { CharacterHead } from "./CharacterHead";
import { AimController } from "./AimController";
import { ItemsLayer, type ItemAnimationState } from "./ItemsLayer";
import { TargetingOverlay } from "./TargetingOverlay";

export type { ItemAnimationState };

export interface ScenePlayer {
  seat: SeatId;
  name?: string;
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
  tableStep?: number;
  mySeat?: SeatId;
  inventories?: Record<SeatId, readonly (Item | null)[]> | undefined;
  onItemClick?:
    ((item: Item, slotIndex: number, seat: SeatId) => void) | undefined;
  targetingItemType?: ItemType | null | undefined;
  onTargetSelect?: ((seat: SeatId) => void) | undefined;
  itemAnimations?: readonly ItemAnimationState[] | undefined;
  onItemAnimationComplete?: ((itemId: Item["id"]) => void) | undefined;
  shotgunMode?: "on-table" | "pov";
  shotgunLocked?: boolean;
  shotgunAimAt?: SeatId | null;
  shotgunFiring?: boolean;
  /** Seat of an opponent who has picked the gun up. */
  shotgunHolderSeat?: SeatId | undefined;
  sawActive?: boolean;
  onShotgunClick?: (() => void) | undefined;
  onShotgunPickupComplete?: (() => void) | undefined;
  isAiming?: boolean;
  onAimChange?: ((seat: SeatId | null) => void) | undefined;
  onShoot?: ((seat: SeatId) => void) | undefined;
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
  tableStep,
  currentSeat,
  mySeat,
  inventories,
  onItemClick,
  targetingItemType = null,
  onTargetSelect,
  itemAnimations = [],
  onItemAnimationComplete,
  shotgunMode = "on-table",
  shotgunLocked,
  shotgunAimAt = null,
  shotgunFiring = false,
  shotgunHolderSeat,
  sawActive = false,
  onShotgunClick,
  onShotgunPickupComplete,
  isAiming = false,
  onAimChange,
  onShoot,
}: GameSceneContentProps) {
  const resolvedShotgunLocked = shotgunLocked ?? isShotgunLocked;
  const activeSeatSet = new Set(players.map((p) => p.seat));
  const turnProp: "left" | "right" = turnDirection === "ccw" ? "left" : "right";
  const inventoriesBySeat: Partial<Record<SeatId, readonly (Item | null)[]>> =
    inventories ??
    (mySeat && inventories ? { [mySeat]: inventories[mySeat] } : {});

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
      {showDebug &&
        SEAT_ORDER.map((id) => (
          <mesh key={id} position={SEATS[id].position}>
            <sphereGeometry args={[0.04]} />
            <meshBasicMaterial color="#ff6c00" />
          </mesh>
        ))}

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
          step={tableStep ?? -2}
          speed={800}
          shellTypes={shellTypes}
          isShellMachineOpen={isShellMachineOpen}
        />

        <TableLights
          turn={turnProp}
          currentSeat={currentSeat ?? "N"}
          hasWin={hasWin}
        />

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

        {/*{players.map((player) => {
          if (player.hp <= 0) return null;
          const briefcaseT = briefcaseTransformForSeat(player.seat);
          return (
            <Briefcase
              key={`briefcase-${player.seat}`}
              open={isBriefcaseOpen}
              position={briefcaseT.position}
              rotation={briefcaseT.rotation}
            />
          );
        })}*/}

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

      <Shotgun
        mode={
          shotgunMode === "on-table" && shotgunHolderSeat ? "held" : shotgunMode
        }
        holderSeat={shotgunHolderSeat}
        sawed={sawActive}
        locked={resolvedShotgunLocked}
        povSeat={mySeat ?? povSeat ?? "N"}
        tableStep={tableStep ?? -2}
        aimAt={shotgunAimAt}
        firing={shotgunFiring}
        onArrival={onShotgunPickupComplete}
        onClick={onShotgunClick}
      />

      {isAiming && mySeat && (
        <AimController
          active={isAiming}
          mySeat={mySeat}
          players={players}
          onAimChange={onAimChange}
          onShoot={onShoot}
        />
      )}

      <ItemsLayer
        players={players}
        inventories={inventoriesBySeat}
        itemAnimations={itemAnimations}
        onItemClick={onItemClick}
        onItemAnimationComplete={onItemAnimationComplete}
      />
      <TargetingOverlay
        targetingItemType={targetingItemType}
        mySeat={mySeat}
        players={players}
        onTargetSelect={onTargetSelect}
      />
    </group>
  );
}
