import { Grid, Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Sphere, Vector3, type Group } from "three";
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
import { TabletopShotgun } from "./TabletopShotgun";
import { ItemModel } from "./ItemModel";
import type { Item, ItemType, ShellType } from "@buckshot/types";
import type { Vec3 } from "@/lib/three/animations/types";
import { CharacterHead } from "./CharacterHead";
import { useEffect, useRef, useState } from "react";
import { ItemOnTable } from "./ItemOnTable";
import { Shell } from "./Shell";
import {
  inventorySlotRotation,
  inventorySlotWorld,
  INVENTORY_ITEM_SCALE,
  targetAreaWorld,
} from "@/lib/three/inventory";

export interface ItemAnimationState {
  seat: SeatId;
  slotIndex: number;
  targetSeat: SeatId;
  item: Item;
  ejectedShellType?: ShellType;
  flightTarget?: Vec3;
  persist?: boolean;
}

function EjectedShellVisual({ type }: { type: ShellType }) {
  const groupRef = useRef<Group>(null);
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    elapsedRef.current += delta;
    if (elapsedRef.current >= 0.5 && groupRef.current) {
      groupRef.current.visible = false;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.16, 0]} scale={SCENE_SCALE}>
      <Shell type={type} ejectTrigger={1} />
    </group>
  );
}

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
  onShotgunClick?: (() => void) | undefined;
  onShotgunPickupComplete?: (() => void) | undefined;
  isAiming?: boolean;
  onAimChange?: ((seat: SeatId | null) => void) | undefined;
  onShoot?: ((seat: SeatId) => void) | undefined;
}

interface AimControllerProps {
  active: boolean;
  mySeat: SeatId;
  players: readonly ScenePlayer[];
  onAimChange?: ((seat: SeatId | null) => void) | undefined;
  onShoot?: ((seat: SeatId) => void) | undefined;
}

function AimController({
  active,
  mySeat,
  players,
  onAimChange,
  onShoot,
}: AimControllerProps) {
  const { camera, gl, pointer, raycaster } = useThree();
  const aimRef = useRef<SeatId | null>(null);
  const startTouchRef = useRef<{ x: number; y: number } | null>(null);

  useFrame(() => {
    if (!active) {
      if (aimRef.current !== null) {
        aimRef.current = null;
        onAimChange?.(null);
      }
      return;
    }

    let nextAim: SeatId | null = null;
    if (pointer.y < -0.5) {
      nextAim = mySeat;
    } else {
      let nearestDistance = Number.POSITIVE_INFINITY;
      const intersection = new Vector3();
      for (const player of players) {
        if (player.hp <= 0 || player.seat === mySeat) continue;
        const seatPosition = SEATS[player.seat].position;
        const center = new Vector3(
          seatPosition[0],
          seatPosition[1] + 0.3,
          seatPosition[2],
        );
        const hit = raycaster.ray.intersectSphere(
          new Sphere(center, 0.35),
          intersection,
        );
        if (!hit) continue;
        const distance = camera.position.distanceTo(hit);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nextAim = player.seat;
        }
      }
    }
    if (nextAim !== aimRef.current) {
      aimRef.current = nextAim;
      onAimChange?.(nextAim);
    }
  });

  useEffect(() => {
    if (!active) return;
    const element = gl.domElement;
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      const aimedAt = aimRef.current;
      if (aimedAt) onShoot?.(aimedAt);
    };
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch) startTouchRef.current = { x: touch.clientX, y: touch.clientY };
    };
    const onTouchEnd = (event: TouchEvent) => {
      const start = startTouchRef.current;
      const touch = event.changedTouches[0];
      startTouchRef.current = null;
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = start.y - touch.clientY;
      const opponents = players
        .filter((player) => player.hp > 0 && player.seat !== mySeat)
        .map((player) => player.seat);
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) && opponents.length) {
        const currentIndex = aimRef.current
          ? opponents.indexOf(aimRef.current)
          : -1;
        const nextIndex =
          (currentIndex + (dx > 0 ? 1 : -1) + opponents.length) %
          opponents.length;
        const nextAim = opponents[nextIndex]!;
        aimRef.current = nextAim;
        onAimChange?.(nextAim);
      } else if (dy > 40) {
        onShoot?.(aimRef.current ?? mySeat);
      }
    };

    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("touchstart", onTouchStart, { passive: true });
    element.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("touchstart", onTouchStart);
      element.removeEventListener("touchend", onTouchEnd);
    };
  }, [active, gl, mySeat, onAimChange, onShoot, players]);

  return null;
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
  onShotgunClick,
  onShotgunPickupComplete,
  isAiming = false,
  onAimChange,
  onShoot,
}: GameSceneContentProps) {
  const resolvedShotgunLocked = shotgunLocked ?? isShotgunLocked;
  const activeSeatSet = new Set(players.map((p) => p.seat));
  const turnProp: "left" | "right" = turnDirection === "ccw" ? "left" : "right";
  const [hoveredSlot, setHoveredSlot] = useState<{
    seat: SeatId;
    slotIndex: number;
  } | null>(null);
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
          step={tableStep ?? -2}
          speed={800}
          shellTypes={shellTypes}
          isShellMachineOpen={isShellMachineOpen}
        />

        <TableLights turn={turnProp} currentSeat={currentSeat ?? "N"} hasWin={hasWin} />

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

      <TabletopShotgun
        mode={shotgunMode}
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

      {SEAT_ORDER.map((seat) => {
        const player = players.find((candidate) => candidate.seat === seat);
        const seatInventory = inventoriesBySeat[seat];
        if (!player || player.hp <= 0 || !seatInventory) return null;
        return Array.from({ length: 8 }, (_, slotIndex) => {
          if (
            itemAnimations.some(
              (animation) =>
                animation.seat === seat && animation.slotIndex === slotIndex,
            )
          ) {
            return null;
          }
          const item = seatInventory[slotIndex] ?? null;
          if (!item) return null;
          return (
            <ItemOnTable
              key={`inv-${seat}-${slotIndex}`}
              type={item.type}
              position={inventorySlotWorld(seat, slotIndex)}
              rotationY={inventorySlotRotation(seat, slotIndex, item.type)}
              hovered={
                hoveredSlot?.seat === seat &&
                hoveredSlot.slotIndex === slotIndex
              }
              onHover={(hovered) =>
                setHoveredSlot(hovered ? { seat, slotIndex } : null)
              }
              onClick={() => onItemClick?.(item, slotIndex, seat)}
            />
          );
        });
      })}

      {/* Usage animations are shared with every client through game events. */}
      {itemAnimations.map((itemAnimation) => (
        <group
          key={`anim-${itemAnimation.seat}-${itemAnimation.slotIndex}-${itemAnimation.item.id}-${itemAnimation.targetSeat}-${itemAnimation.persist ? "waiting" : "flight"}`}
        >
          <ItemOnTable
            type={itemAnimation.item.type}
            position={inventorySlotWorld(
              itemAnimation.seat,
              itemAnimation.slotIndex,
            )}
            rotationY={inventorySlotRotation(
              itemAnimation.seat,
              itemAnimation.slotIndex,
              itemAnimation.item.type,
            )}
            hovered={false}
            onHover={() => {}}
            onClick={() => {}}
            active={true}
            targetPosition={
              itemAnimation.flightTarget ??
              SEATS[itemAnimation.targetSeat].position
            }
            onActiveComplete={() =>
              itemAnimation.persist
                ? undefined
                : onItemAnimationComplete?.(itemAnimation.item.id)
            }
          />
          {itemAnimation.ejectedShellType && (
            <EjectedShellVisual type={itemAnimation.ejectedShellType} />
          )}
        </group>
      ))}

      {/* Jammer targets are named and clickable in the scene. */}
      {targetingItemType === "jammer" &&
        mySeat &&
        SEAT_ORDER.filter((s) => s !== mySeat).map((seat) => {
          const player = players.find((candidate) => candidate.seat === seat);
          if (!player || player.hp <= 0) return null;
          const spherePos = targetAreaWorld(seat);
          const namePos: Vec3 = [
            spherePos[0],
            spherePos[1] + 0.35,
            spherePos[2],
          ];
          return (
            <group key={`jammer-target-${seat}`}>
              <mesh
                position={spherePos}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) onTargetSelect?.(seat);
                }}
              >
                <sphereGeometry args={[0.35, 16, 16]} />
                <meshBasicMaterial
                  color="#ff3333"
                  transparent
                  opacity={0.3}
                  depthWrite={false}
                />
              </mesh>
              <Text
                position={namePos}
                fontSize={0.12}
                color="#ffffff"
                anchorX="center"
                anchorY="middle"
                outlineWidth={0.01}
                outlineColor="#000000"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) onTargetSelect?.(seat);
                }}
              >
                {player.name ?? "Player"}
              </Text>
            </group>
          );
        })}

      {targetingItemType === "adrenaline" && (
        <group position={[0, 0.55, 0]} scale={INVENTORY_ITEM_SCALE * 1.4}>
          <ItemModel type="adrenaline" state="active" />
        </group>
      )}
    </group>
  );
}
