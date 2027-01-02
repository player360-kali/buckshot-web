import { Canvas } from "@react-three/fiber";
import { useEffect, Suspense, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Item } from "@buckshot/types";
import {
  GameSceneContent,
  type ItemAnimationState,
  type ScenePlayer,
} from "@/components/three/GameSceneContent";
import { CameraController } from "@/components/three/CameraController";
import { GameOver } from "@/components/hud/GameOver";
import { HitFlash } from "@/components/hud/HitFlash";
import { SecretPanel } from "@/components/hud/SecretPanel";
import { TurnBanner } from "@/components/hud/TurnBanner";
import { SceneReady, WaitingOverlay } from "@/components/WaitingOverlay";
import { useAnimationSequencer } from "@/hooks/use-animation-sequencer";
import { useGameEvents, type ShotgunMode } from "@/hooks/use-game-events";
import { useHitFlash } from "@/hooks/use-hit-flash";
import { usePlayerActions } from "@/hooks/use-player-actions";
import { useRoundIntro } from "@/hooks/use-round-intro";
import { useAssetStore } from "@/lib/assets";
import { socket } from "@/lib/socket";
import type { CameraView } from "@/lib/three/cameras";
import {
  seatForPlayerIndex,
  seatsAround,
  type SeatId,
} from "@/lib/three/layout";
import { useAnimationQueue } from "@/stores/animation-queue";
import { useGameStore } from "@/stores/game-store";
import { usePresenceStore } from "@/stores/presence-store";
import { useRoomStore } from "@/stores/room-store";
import { useSessionStore } from "@/stores/session-store";

function Sequencer() {
  useAnimationSequencer();
  return null;
}

export default function GamePage() {
  const navigate = useNavigate();
  const gameState = useGameStore((state) => state.gameState);
  const room = useGameStore((state) => state.room);
  const storePlayerId = useGameStore((state) => state.playerId);
  const playerId = useSessionStore((state) => state.playerId) ?? storePlayerId;
  const clearSession = useSessionStore((state) => state.clear);
  const everyoneReady = usePresenceStore((s) => s.waiting?.length === 0);
  const assetsReady = useAssetStore((s) => s.status === "ready");
  const [lastError, setLastError] = useState<string | null>(null);
  const [itemAnimations, setItemAnimations] = useState<ItemAnimationState[]>(
    [],
  );
  const [shotgunMode, setShotgunMode] = useState<ShotgunMode>("on-table");
  const { hitFlash, hitFlashTransitionMs, flashHit } = useHitFlash();
  const { isAnimating, winnerId, shotgunFiring, shot, hitSeat, remoteAim } =
    useGameEvents({
      playerId,
      setShotgunMode,
      setItemAnimations,
      setLastError,
      flashHit,
    });

  const mySeat: SeatId = useMemo(() => {
    if (!room || !playerId) return "N";
    const idx = room.players.findIndex((p) => p.id === playerId);
    return seatForPlayerIndex(idx >= 0 ? idx : 0, room.players.length);
  }, [room, playerId]);

  const currentSeat: SeatId = useMemo(() => {
    if (!room || !gameState) return mySeat;
    const index = room.players.findIndex(
      (player) => player.id === gameState.turn.currentPlayerId,
    );
    return seatForPlayerIndex(index >= 0 ? index : 0, room.players.length);
  }, [gameState, mySeat, room]);
  const { shellMachineOpen, briefcaseOpen, tableStep } = useRoundIntro(
    gameState,
    currentSeat,
  );

  const inventories = useMemo(() => {
    if (!room || !gameState) return undefined;
    const count = room.players.length;
    const result: Record<SeatId, Array<Item | null>> = {
      N: [],
      E: [],
      S: [],
      W: [],
    };
    room.players.forEach((p, i) => {
      const seat = seatForPlayerIndex(i, count);
      result[seat] = Array.from(
        { length: 8 },
        (_, idx) => p.inventory[idx] ?? null,
      );
    });
    return result;
  }, [room, gameState]);

  const currentPlayer = room?.players.find(
    (player) => player.id === gameState?.turn.currentPlayerId,
  );

  const {
    isMyTurn,
    canAct,
    pickupAnimating,
    aimTargetSeat,
    setAimTargetSeat,
    targeting,
    removeItemAnimation,
    handleShotgunClick,
    handlePickupComplete,
    handleConfirmShot,
    handleItemClick,
    handleTargetSelect,
  } = usePlayerActions({
    room,
    gameState,
    playerId,
    mySeat,
    inputOpen: !isAnimating && everyoneReady,
    shotgunMode,
    setShotgunMode,
    setItemAnimations,
    setLastError,
  });

  // The HTML "You" button hides the pointer from the canvas, so track it here.
  const [selfHover, setSelfHover] = useState(false);
  const aimSeat = selfHover ? mySeat : aimTargetSeat;

  // Tell the others where the gun is pointing.
  const holding = shotgunMode === "pov" && canAct;
  useEffect(() => {
    if (holding) socket.emit("game:aim", { seat: aimSeat });
  }, [aimSeat, holding]);

  const scenePlayers: ScenePlayer[] = useMemo(() => {
    if (!room || !gameState) return [];
    const count = room.players.length;
    return room.players.map((p, i) => ({
      seat: seatForPlayerIndex(i, count),
      name: p.name,
      hp: p.hp,
      maxHp: p.maxHp,
      isCurrent: p.id === gameState.turn.currentPlayerId,
    }));
  }, [room, gameState]);

  // While the gun is mine the view follows the aim: straight ahead until the
  // mouse picks someone else. A self shot keeps the normal view.
  const aimed = shot?.actorSeat === mySeat ? shot.targetSeat : aimSeat;
  const mineNow = shot ? shot.actorSeat === mySeat : shotgunMode === "pov";
  let povLookSeat: SeatId | null = null;
  if (mineNow && aimed !== mySeat) {
    const ahead = seatsAround(mySeat).ahead;
    const opponents = scenePlayers.filter(
      (player) => player.seat !== mySeat && player.hp > 0,
    );
    povLookSeat =
      aimed ??
      (opponents.find((player) => player.seat === ahead) ?? opponents[0])
        ?.seat ??
      null;
  }

  // Shell machine at round start, then the gun's target or whoever's turn it is.
  const cameraView: CameraView = useMemo(() => {
    if (shellMachineOpen) return { kind: "shellMachine" };
    if (povLookSeat) return { kind: "aim", seat: povLookSeat };
    if (!mineNow && currentSeat !== mySeat) {
      return { kind: "focusPlayer", seat: currentSeat };
    }
    return { kind: "pov", seat: mySeat };
  }, [currentSeat, mineNow, mySeat, povLookSeat, shellMachineOpen]);

  const leaveGame = () => {
    socket.emit("room:leave", (response) => {
      if (!response.ok) {
        setLastError(response.error);
        return;
      }
      clearSession();
      useRoomStore.getState().clear();
      useGameStore.setState({
        gameState: null,
        room: null,
        playerId: null,
        secretEvents: [],
      });
      useAnimationQueue.getState().clear();
      usePresenceStore.setState({ waiting: null });
      navigate("/");
    });
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#050505] text-white">
      <Canvas>
        <CameraController
          view={cameraView}
          povSeat={mySeat}
          sink={hitSeat === mySeat ? 0.9 : 0}
        />
        <color attach="background" args={["#050505"]} />
        <fog attach="fog" args={["#0a0c0a", 4, 14]} />
        <ambientLight intensity={9.15} color="#2a3228" />
        <pointLight
          position={[0, 3.5, 0]}
          color="#ffa050"
          intensity={3}
          distance={14}
          decay={2}
          castShadow
          shadow-bias={0.03}
          shadow-normalBias={1.0}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        {assetsReady && (
          <Suspense fallback={null}>
            <GameSceneContent
              povSeat={mySeat}
              players={scenePlayers}
              currentSeat={currentSeat}
              tableStep={tableStep}
              turnDirection={gameState?.turn.direction === -1 ? "ccw" : "cw"}
              hasWin={winnerId !== null}
              roundNumber={gameState?.round.roundNumber ?? 0}
              isShellMachineOpen={shellMachineOpen}
              isBriefcaseOpen={briefcaseOpen}
              shellTypes={
                gameState?.round.shells.map((shell) => shell.type) ?? []
              }
              inventories={inventories}
              mySeat={mySeat}
              onItemClick={handleItemClick}
              targetingItemType={targeting?.item.type ?? null}
              onTargetSelect={handleTargetSelect}
              itemAnimations={itemAnimations}
              onItemAnimationComplete={removeItemAnimation}
              shotgunMode={shotgunMode}
              shotgunLocked={
                !isMyTurn ||
                gameState?.phase !== "playing" ||
                shotgunMode !== "on-table" ||
                Boolean(gameState?.turn.shotgunPickedUp)
              }
              shotgunAimAt={
                shot?.targetSeat ??
                (shotgunMode === "pov"
                  ? aimSeat
                  : gameState?.turn.shotgunPickedUp &&
                      remoteAim?.playerId === gameState.turn.currentPlayerId
                    ? remoteAim.seat
                    : null)
              }
              shotgunLunge={shot?.lunge ?? false}
              hitSeat={hitSeat}
              povLookSeat={povLookSeat}
              shotgunFiring={shotgunFiring}
              shotgunHolderSeat={
                shot && shot.actorSeat !== mySeat
                  ? shot.actorSeat
                  : !isMyTurn && gameState?.turn.shotgunPickedUp
                    ? currentSeat
                    : undefined
              }
              sawActive={gameState?.turn.sawActive ?? false}
              onShotgunClick={handleShotgunClick}
              onShotgunPickupComplete={handlePickupComplete}
              isAiming={shotgunMode === "pov" && !pickupAnimating && canAct}
              onAimChange={setAimTargetSeat}
              onShoot={handleConfirmShot}
            />
            <SceneReady />
          </Suspense>
        )}
        <Sequencer />
      </Canvas>

      <TurnBanner
        round={gameState?.round.roundNumber}
        canAct={canAct}
        currentName={currentPlayer?.name}
      />

      {shotgunMode === "pov" && !pickupAnimating && canAct && (
        <button
          type="button"
          data-aimed={aimSeat === mySeat}
          onPointerEnter={() => setSelfHover(true)}
          onPointerLeave={() => setSelfHover(false)}
          className="absolute bottom-16 left-1/2 z-20 -translate-x-1/2 rounded-xl border-2 border-white/60 bg-black/70 px-6 py-3 text-2xl font-bold text-white backdrop-blur hover:bg-white/20 data-[aimed=true]:border-red-500 data-[aimed=true]:bg-red-500/30"
          onClick={() => {
            setSelfHover(false);
            handleConfirmShot(mySeat);
          }}
        >
          You
        </button>
      )}

      {room && !winnerId && <WaitingOverlay room={room} playerId={playerId} />}

      {!winnerId && (
        <button
          type="button"
          onClick={leaveGame}
          className="absolute bottom-3 right-3 z-40 rounded-lg border border-white/20 bg-black/70 px-4 py-2 text-sm font-semibold backdrop-blur hover:bg-white/10"
        >
          Leave
        </button>
      )}

      <HitFlash opacity={hitFlash} transitionMs={hitFlashTransitionMs} />
      <SecretPanel />

      {lastError && (
        <div
          role="alert"
          className="absolute right-3 top-3 z-30 rounded-lg border border-red-400/40 bg-red-950/90 px-3 py-2 text-sm"
        >
          Action failed: {lastError}
        </div>
      )}

      {winnerId && (
        <GameOver
          winnerName={
            room?.players.find((player) => player.id === winnerId)?.name ??
            "Winner"
          }
          onLeave={leaveGame}
        />
      )}
    </main>
  );
}
