import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Item, PlayerId, TurnAction } from "@buckshot/types";
import type {
  GameActionResultPayload,
  GameEndPayload,
  GameRoundStartedPayload,
  GameSecretPayload,
  GameStateSyncPayload,
  RoomStatePayload,
} from "@buckshot/networking";
import {
  GameSceneContent,
  type ItemAnimationState,
  type ScenePlayer,
} from "@/components/three/GameSceneContent";
import { CameraController } from "@/components/three/CameraController";
import { useAnimationSequencer } from "@/hooks/use-animation-sequencer";
import { playSound, preloadAudio } from "@/lib/audio";
import { mapEventsToSteps } from "@/lib/three/animations/mapping";
import type { CameraView } from "@/lib/three/cameras";
import {
  SEAT_ORDER,
  seatForPlayerIndex,
  type SeatId,
} from "@/lib/three/layout";
import { socket } from "@/lib/socket";
import { useAnimationQueue } from "@/stores/animation-queue";
import { useGameStore } from "@/stores/game-store";
import { useRoomStore } from "@/stores/room-store";
import { useSessionStore } from "@/stores/session-store";
import { uuid } from "@/lib/uuid";
import { useAssetStore } from "@/lib/assets";
import { usePresenceStore } from "@/stores/presence-store";
import { SceneReady, WaitingOverlay } from "@/components/WaitingOverlay";

const SHELL_REVEAL_MS = 3000;
/** How long the next event waits for an item animation. Tune to taste. */
const ITEM_ANIMATION_MS = 1500;

function Sequencer() {
  useAnimationSequencer();
  return null;
}

const GAME_SOUNDS = {
  liveShot: "/audio/temp gunshot_live.wav",
  blankShot: "/audio/temp gunshot_blank.wav",
  rack: "/audio/rack shotgun.ogg",
  healthDown: "/audio/health counter reduce health.ogg",
  winner: "/audio/winner.ogg",
} as const;

export default function GamePage() {
  const navigate = useNavigate();
  const gameState = useGameStore((state) => state.gameState);
  const room = useGameStore((state) => state.room);
  const storePlayerId = useGameStore((state) => state.playerId);
  const setGameState = useGameStore((state) => state.setGameState);
  const setRoom = useGameStore((state) => state.setRoom);
  const setPlayerId = useGameStore((state) => state.setPlayerId);
  const addSecret = useGameStore((state) => state.addSecret);
  const clearSecret = useGameStore((state) => state.clearSecret);
  const play = useAnimationQueue((state) => state.play);
  const playerId = useSessionStore((state) => state.playerId) ?? storePlayerId;
  const sessionToken = useSessionStore((state) => state.sessionToken);
  const clearSession = useSessionStore((state) => state.clear);
  const secretEvents = useGameStore((state) => state.secretEvents);
  // Server events are applied one at a time, each after the previous animation.
  const eventChain = useRef(Promise.resolve());
  const [isAnimating, setIsAnimating] = useState(false);
  const everyoneReady = usePresenceStore((s) => s.waiting?.length === 0);
  const revealedRoundRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const assetsReady = useAssetStore((s) => s.status === "ready");
  const [winnerId, setWinnerId] = useState<PlayerId | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [itemAnimations, setItemAnimations] = useState<ItemAnimationState[]>(
    [],
  );
  type ShotgunMode = "on-table" | "pov";
  const [shotgunMode, setShotgunMode] = useState<ShotgunMode>("on-table");
  const [pickupAnimating, setPickupAnimating] = useState(false);
  const [aimTargetSeat, setAimTargetSeat] = useState<SeatId | null>(null);
  const [shotgunFiring, setShotgunFiring] = useState(false);
  const [hitFlash, setHitFlash] = useState(0);
  const [hitFlashTransitionMs, setHitFlashTransitionMs] = useState(0);
  const hitFlashTimerRef = useRef<number | null>(null);
  const shotgunResetTimerRef = useRef<number | null>(null);
  const [shellMachineOpen, setShellMachineOpen] = useState(false);
  const [briefcaseOpen, setBriefcaseOpen] = useState(false);
  const [tableStep, setTableStep] = useState(0);
  const previousCurrentSeatRef = useRef<SeatId | null>(null);
  const [targeting, setTargeting] = useState<{
    item: Item;
    slotIndex: number;
  } | null>(null);

  useEffect(() => {
    preloadAudio(Object.values(GAME_SOUNDS));
    if (playerId) setPlayerId(playerId);

    const onRoomState = (payload: RoomStatePayload) => {
      setRoom(payload.room);
      if (payload.gameState) setGameState(payload.gameState);
      setPlayerId(payload.you.playerId);
    };
    const enqueue = (run: () => void | Promise<void>) => {
      eventChain.current = eventChain.current.then(run).catch(console.error);
    };
    const onRoundStarted = (payload: GameRoundStartedPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      setWinnerId(null);
      clearSecret();
    };
    const onActionResult = async (payload: GameActionResultPayload) => {
      setIsAnimating(true);
      // Keep the pre-action room snapshot: the server payload already has
      // consumed items removed from inventory.
      const previousRoom = useGameStore.getState().room;
      const steps = mapEventsToSteps(payload.publicEvents);
      play(steps);
      const isShot = payload.publicEvents.some(
        (event) => event.type === "shot",
      );
      const holdMs = Math.max(
        steps.reduce((sum, step) => sum + step.duration, 0) * 1000,
        payload.publicEvents.some((event) => event.type === "item_used")
          ? ITEM_ANIMATION_MS
          : 0,
      );

      if (previousRoom) {
        const seatForPlayer = (id: PlayerId): SeatId | null => {
          const index = previousRoom.players.findIndex(
            (player) => player.id === id,
          );
          return index < 0
            ? null
            : seatForPlayerIndex(index, previousRoom.players.length);
        };
        const usedEvents = payload.publicEvents.filter(
          (event) => event.type === "item_used",
        );
        const stolenEvent = payload.publicEvents.find(
          (event) => event.type === "item_stolen",
        );
        const ejectedShellType = payload.publicEvents.some(
          (event) => event.type === "shell_ejected",
        )
          ? payload.state.round.ejectedShells.at(-1)?.type
          : undefined;
        const animations: ItemAnimationState[] = [];

        if (stolenEvent) {
          const actorValue = stolenEvent.data.playerId;
          const targetValue = stolenEvent.data.fromPlayerId;
          if (
            typeof actorValue === "string" &&
            typeof targetValue === "string"
          ) {
            const actorId = actorValue as PlayerId;
            const actor = previousRoom.players.find(
              (player) => player.id === actorId,
            );
            const actorSeat = seatForPlayer(actorId);
            const targetSeat = seatForPlayer(targetValue as PlayerId);
            const remaining =
              payload.room.players.find((player) => player.id === actorId)
                ?.inventory ?? [];
            const usedItem = actor?.inventory.find(
              (item): item is Item =>
                item !== null &&
                item.type === "adrenaline" &&
                !remaining.some((candidate) => candidate?.id === item.id),
            );
            const slotIndex = usedItem
              ? actor?.inventory.findIndex((item) => item?.id === usedItem.id)
              : -1;
            if (
              actorSeat &&
              targetSeat &&
              usedItem &&
              slotIndex !== undefined &&
              slotIndex >= 0
            ) {
              animations.push({
                seat: actorSeat,
                slotIndex,
                targetSeat,
                item: usedItem,
                ...(ejectedShellType ? { ejectedShellType } : {}),
              });
            }
          }
        } else {
          for (const event of usedEvents) {
            const playerValue = event.data.playerId;
            const itemType = event.data.itemType;
            if (typeof playerValue !== "string" || typeof itemType !== "string")
              continue;
            const actorId = playerValue as PlayerId;
            const actor = previousRoom.players.find(
              (player) => player.id === actorId,
            );
            const actorSeat = seatForPlayer(actorId);
            const remaining =
              payload.room.players.find((player) => player.id === actorId)
                ?.inventory ?? [];
            const usedItem = actor?.inventory.find(
              (item): item is Item =>
                item !== null &&
                item.type === itemType &&
                !remaining.some((candidate) => candidate?.id === item.id),
            );
            const slotIndex = usedItem
              ? actor?.inventory.findIndex((item) => item?.id === usedItem.id)
              : -1;
            if (
              !actorSeat ||
              !usedItem ||
              slotIndex === undefined ||
              slotIndex < 0
            )
              continue;

            let targetSeat = actorSeat;
            if (itemType === "jammer") {
              const skipped = payload.publicEvents.find(
                (candidate) =>
                  candidate.type === "player_skipped_next_turn" &&
                  typeof candidate.data.playerId === "string",
              );
              if (skipped && typeof skipped.data.playerId === "string") {
                targetSeat =
                  seatForPlayer(skipped.data.playerId as PlayerId) ?? actorSeat;
              }
            }
            animations.push({
              seat: actorSeat,
              slotIndex,
              targetSeat,
              item: usedItem,
              ...(ejectedShellType ? { ejectedShellType } : {}),
            });
          }
        }

        if (animations.length > 0) {
          setItemAnimations((current) => {
            const next = [...current];
            for (const animation of animations) {
              const existingIndex = next.findIndex(
                (entry) => entry.item.id === animation.item.id,
              );
              if (existingIndex < 0) {
                next.push(animation);
              } else {
                next[existingIndex] = animation;
              }
            }
            return next;
          });
        }
      }

      const commit = () => {
        setGameState(payload.state);
        setRoom(payload.room);
      };
      if (!isShot) commit();

      for (const event of payload.publicEvents) {
        if (event.type === "shotgun_picked_up") {
          const actorValue = event.data.playerId;
          if (typeof actorValue === "string") {
            const actorIndex = payload.room.players.findIndex(
              (candidate) => candidate.id === actorValue,
            );
            if (actorIndex >= 0) {
              if (actorValue === playerId) setShotgunMode("pov");
            }
          }
        } else if (event.type === "shot") {
          playSound(
            event.data.shellType === "live"
              ? GAME_SOUNDS.liveShot
              : GAME_SOUNDS.blankShot,
          );
          const actorValue = event.data.actorPlayerId;
          if (typeof actorValue === "string") {
            if (actorValue === playerId) setShotgunMode("pov");
          }
          setShotgunFiring(true);
          if (
            event.data.isSelfShot === true &&
            event.data.shellType === "live"
          ) {
            flashHit(0.7, 400);
          }
          if (shotgunResetTimerRef.current !== null) {
            window.clearTimeout(shotgunResetTimerRef.current);
          }
          shotgunResetTimerRef.current = window.setTimeout(() => {
            setShotgunFiring(false);
            if (actorValue === playerId) setShotgunMode("on-table");
          }, 200);
        } else if (
          event.type === "hp_changed" &&
          typeof event.data.delta === "number" &&
          event.data.delta < 0
        ) {
          playSound(GAME_SOUNDS.healthDown);
          const victim = event.data.playerId;
          const selfLiveShot = payload.publicEvents.some(
            (candidate) =>
              candidate.type === "shot" &&
              candidate.data.actorPlayerId === playerId &&
              candidate.data.isSelfShot === true &&
              candidate.data.shellType === "live",
          );
          flashHit(
            victim === playerId ? (selfLiveShot ? 0.7 : 0.5) : 0.2,
            victim === playerId ? 400 : 300,
          );
        } else if (event.type === "shell_ejected") {
          playSound(GAME_SOUNDS.rack);
        }
      }

      await new Promise((resolve) => window.setTimeout(resolve, holdMs));
      if (isShot) commit();
      setIsAnimating(false);
    };
    const onSecret = (payload: GameSecretPayload) =>
      payload.events.forEach(addSecret);
    const onGameEnd = (payload: GameEndPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      setWinnerId(payload.winnerId);
      playSound(GAME_SOUNDS.winner);
    };
    const onStateSync = (payload: GameStateSyncPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      setPlayerId(payload.you.playerId);
    };

    const queuedRoundStarted = (payload: GameRoundStartedPayload) =>
      enqueue(() => onRoundStarted(payload));
    const queuedActionResult = (payload: GameActionResultPayload) =>
      enqueue(() => onActionResult(payload));
    const queuedGameEnd = (payload: GameEndPayload) =>
      enqueue(() => onGameEnd(payload));

    socket.on("room:state", onRoomState);
    socket.on("game:round_started", queuedRoundStarted);
    socket.on("game:action_result", queuedActionResult);
    socket.on("game:secret", onSecret);
    socket.on("game:end", queuedGameEnd);
    socket.on("game:state_sync", onStateSync);

    if (!socket.connected) {
      if (sessionToken) {
        socket.once("connect", () => {
          socket.emit("session:resume", { sessionToken }, (response) => {
            if (!response.ok) setLastError(response.error);
          });
        });
      }
      socket.connect();
    }

    return () => {
      socket.off("room:state", onRoomState);
      socket.off("game:round_started", queuedRoundStarted);
      socket.off("game:action_result", queuedActionResult);
      socket.off("game:secret", onSecret);
      socket.off("game:end", queuedGameEnd);
      socket.off("game:state_sync", onStateSync);
    };
  }, [
    addSecret,
    clearSecret,
    play,
    playerId,
    sessionToken,
    setGameState,
    setPlayerId,
    setRoom,
  ]);

  const flashHit = (opacity: number, durationMs: number) => {
    setHitFlashTransitionMs(0);
    setHitFlash(opacity);
    if (hitFlashTimerRef.current !== null) {
      window.clearTimeout(hitFlashTimerRef.current);
    }
    hitFlashTimerRef.current = window.setTimeout(() => {
      setHitFlashTransitionMs(durationMs);
      setHitFlash(0);
    }, 40);
  };

  const mySeat: SeatId = useMemo(() => {
    if (!room || !playerId) return "N";
    const idx = room.players.findIndex((p) => p.id === playerId);
    return seatForPlayerIndex(idx >= 0 ? idx : 0, room.players.length);
  }, [room, playerId]);

  const cameraView: CameraView = useMemo(
    () => ({ kind: "pov", seat: mySeat }),
    [mySeat],
  );

  const currentSeat: SeatId = useMemo(() => {
    if (!room || !gameState) return mySeat;
    const index = room.players.findIndex(
      (player) => player.id === gameState.turn.currentPlayerId,
    );
    return seatForPlayerIndex(index >= 0 ? index : 0, room.players.length);
  }, [gameState, mySeat, room]);

  const currentSeatRef = useRef(currentSeat);
  currentSeatRef.current = currentSeat;
  const roundNumber = gameState?.round.roundNumber;

  useEffect(() => {
    if (roundNumber === undefined || gameState?.phase !== "playing") return;
    if (!everyoneReady || revealedRoundRef.current === roundNumber) return;
    revealedRoundRef.current = roundNumber;
    setShellMachineOpen(true);
    setBriefcaseOpen(true);
    setTableStep(0);
    previousCurrentSeatRef.current = currentSeatRef.current;
    if (revealTimerRef.current !== null)
      window.clearTimeout(revealTimerRef.current);
    revealTimerRef.current = window.setTimeout(() => {
      setShellMachineOpen(false);
      setBriefcaseOpen(false);
    }, SHELL_REVEAL_MS);
  }, [everyoneReady, gameState?.phase, roundNumber]);

  useEffect(() => {
    const previousSeat = previousCurrentSeatRef.current;
    if (previousSeat === null) {
      previousCurrentSeatRef.current = currentSeat;
      return;
    }
    if (previousSeat === currentSeat) return;
    const seatDelta =
      SEAT_ORDER.indexOf(currentSeat) - SEAT_ORDER.indexOf(previousSeat);
    setTableStep((step) => step + seatDelta);
    previousCurrentSeatRef.current = currentSeat;
  }, [currentSeat]);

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
  const isMyTurn = Boolean(
    gameState && playerId && gameState.turn.currentPlayerId === playerId,
  );
  const isPlaying = gameState?.phase === "playing";
  const canAct =
    !isSending && !isAnimating && everyoneReady && isMyTurn && isPlaying;

  useEffect(() => {
    if (!isPlaying || !isMyTurn) {
      setShotgunMode("on-table");
      setAimTargetSeat(null);
      return;
    }
    if (gameState?.turn.shotgunPickedUp) {
      setShotgunMode("pov");
    } else {
      setShotgunMode("on-table");
    }
  }, [gameState?.turn.shotgunPickedUp, isMyTurn, isPlaying]);

  useEffect(
    () => () => {
      if (hitFlashTimerRef.current !== null)
        window.clearTimeout(hitFlashTimerRef.current);
      if (shotgunResetTimerRef.current !== null)
        window.clearTimeout(shotgunResetTimerRef.current);
    },
    [],
  );

  const removeItemAnimation = (itemId: Item["id"]) => {
    setItemAnimations((current) =>
      current.filter((animation) => animation.item.id !== itemId),
    );
  };

  const sendAction = (action: TurnAction, animatedItemId?: Item["id"]) => {
    if (isSending) return; // ← guard
    setIsSending(true);
    setLastError(null);
    socket.emit("game:action", { actionId: uuid(), action }, (response) => {
      setIsSending(false); // ← reset
      if (!response.ok) {
        setLastError(response.error);
        if (animatedItemId) removeItemAnimation(animatedItemId);
        if (action.type === "pickup_shotgun") setShotgunMode("on-table");
        if (action.type === "pickup_shotgun") setPickupAnimating(false);
      }
    });
  };

  const handleShotgunClick = () => {
    if (!canAct || shotgunMode !== "on-table") return;
    setShotgunMode("pov");
    setPickupAnimating(true);
    sendAction({ type: "pickup_shotgun" });
  };

  const handlePickupComplete = () => {
    setPickupAnimating(false);
    if (isMyTurn && gameState?.turn.shotgunPickedUp) setShotgunMode("pov");
  };

  const handleConfirmShot = (targetSeat: SeatId) => {
    if (!canAct || pickupAnimating || shotgunMode !== "pov" || !room) return;
    if (targetSeat === mySeat) {
      sendAction({ type: "shoot_self" });
      return;
    }
    const targetIndex = room.players.findIndex(
      (_, index) =>
        seatForPlayerIndex(index, room.players.length) === targetSeat,
    );
    const target = targetIndex >= 0 ? room.players[targetIndex] : undefined;
    if (!target || target.hp <= 0) return;
    sendAction({ type: "shoot_opponent", targetPlayerId: target.id });
  };

  const handleItemClick = (item: Item, slotIndex: number, seat: SeatId) => {
    if (!canAct || !room) return;

    if (targeting?.item.type === "adrenaline") {
      if (seat === mySeat || item.type === "adrenaline") return;
      const targetIndex = room.players.findIndex(
        (_, index) => seatForPlayerIndex(index, room.players.length) === seat,
      );
      if (targetIndex < 0) return;
      const targetPlayer = room.players[targetIndex];
      if (!targetPlayer || targetPlayer.hp <= 0) return;

      setItemAnimations((current) => {
        const animation: ItemAnimationState = {
          seat: mySeat,
          slotIndex: targeting.slotIndex,
          targetSeat: seat,
          item: targeting.item,
        };
        const existingIndex = current.findIndex(
          (entry) => entry.item.id === targeting.item.id,
        );
        return existingIndex < 0
          ? [...current, animation]
          : current.map((entry, index) =>
              index === existingIndex ? animation : entry,
            );
      });
      sendAction(
        {
          type: "use_item",
          itemId: targeting.item.id,
          itemType: "adrenaline",
          targetPlayerId: targetPlayer.id,
          targetItemId: item.id,
        },
        targeting.item.id,
      );
      setTargeting(null);
      return;
    }

    if (seat !== mySeat) return;
    if (item.type === "jammer") {
      setTargeting({ item, slotIndex });
      return;
    }
    if (item.type === "adrenaline") {
      setItemAnimations((current) => [
        ...current,
        {
          seat: mySeat,
          slotIndex,
          targetSeat: mySeat,
          item,
          flightTarget: [0, 0.75, 0],
          persist: true,
        },
      ]);
      setTargeting({ item, slotIndex });
      return;
    }
    // Non-targeted → self target
    setItemAnimations((current) => [
      ...current,
      {
        seat: mySeat,
        slotIndex,
        targetSeat: mySeat,
        item,
      },
    ]);
    sendAction(
      { type: "use_item", itemId: item.id, itemType: item.type },
      item.id,
    );
  };

  const handleTargetSelect = (targetSeat: SeatId) => {
    if (!targeting || !room) return;
    if (targeting.item.type !== "jammer") return;
    const count = room.players.length;
    const targetIdx = Array.from({ length: count }, (_, i) => i).find(
      (i) => seatForPlayerIndex(i, count) === targetSeat,
    );
    if (targetIdx === undefined) return;
    const targetPlayer = room.players[targetIdx];
    if (!targetPlayer || targetPlayer.hp <= 0) return;

    setItemAnimations((current) => [
      ...current,
      {
        seat: mySeat,
        slotIndex: targeting.slotIndex,
        targetSeat,
        item: targeting.item,
      },
    ]);
    sendAction(
      {
        type: "use_item",
        itemId: targeting.item.id,
        itemType: targeting.item.type,
        targetPlayerId: targetPlayer.id,
      },
      targeting.item.id,
    );
    setTargeting(null);
  };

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
        <CameraController view={cameraView} povSeat={mySeat} />
        <color attach="background" args={["#050505"]} />
        <fog attach="fog" args={["#0a0c0a", 4, 14]} />
        <ambientLight intensity={0.15} color="#2a3228" />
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
            shotgunAimAt={shotgunMode === "pov" ? aimTargetSeat : null}
            shotgunFiring={shotgunFiring}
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

      <header className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
        <div className="rounded-xl border border-white/10 bg-black/65 px-5 py-2 text-center shadow-lg backdrop-blur">
          <div className="text-xs uppercase tracking-[0.2em] text-white/50">
            Round {gameState?.round.roundNumber ?? "—"}
          </div>
          <div className="font-semibold">
            {canAct
              ? "Your turn"
              : `Waiting for ${currentPlayer?.name ?? "the game"}`}
          </div>
        </div>
      </header>

      {shotgunMode === "pov" && !pickupAnimating && canAct && (
        <button
          type="button"
          data-aimed={aimTargetSeat === mySeat}
          className="absolute bottom-16 left-1/2 z-20 -translate-x-1/2 rounded-xl border-2 border-white/60 bg-black/70 px-6 py-3 text-2xl font-bold text-white backdrop-blur hover:bg-white/20 data-[aimed=true]:border-red-500 data-[aimed=true]:bg-red-500/30"
          onClick={() => handleConfirmShot(mySeat)}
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

      <div
        className="pointer-events-none absolute inset-0 z-20 transition-opacity"
        style={{
          opacity: hitFlash,
          transitionDuration: `${hitFlashTransitionMs}ms`,
          boxShadow: `inset 0 0 120px 40px rgba(180,0,0,${hitFlash >= 0.5 ? 0.8 : 0.35})`,
        }}
      />

      {secretEvents.length > 0 && (
        <aside className="absolute right-3 top-16 z-20 max-w-xs rounded-xl border border-sky-200/30 bg-sky-950/90 p-3 shadow-xl">
          <div className="mb-1 text-xs uppercase tracking-widest text-sky-200">
            Private information
          </div>
          {secretEvents.map((event, index) => (
            <p key={index} className="text-sm">
              {event.type === "shell_revealed" &&
              typeof event.data.shellType === "string"
                ? `Current shell: ${event.data.shellType}`
                : event.type === "shell_position_revealed" &&
                    typeof event.data.position === "number" &&
                    typeof event.data.shellType === "string"
                  ? `Shell ${event.data.position + 1}: ${event.data.shellType}`
                  : event.type.replaceAll("_", " ")}
            </p>
          ))}
          <button
            type="button"
            onClick={clearSecret}
            className="mt-2 rounded border border-white/20 px-2 py-1 text-xs"
          >
            Dismiss
          </button>
        </aside>
      )}

      {lastError && (
        <div
          role="alert"
          className="absolute right-3 top-3 z-30 rounded-lg border border-red-400/40 bg-red-950/90 px-3 py-2 text-sm"
        >
          Action failed: {lastError}
        </div>
      )}

      {winnerId && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/75 p-4 backdrop-blur-sm">
          <section className="w-full max-w-md rounded-2xl border border-amber-300/30 bg-neutral-950 p-7 text-center shadow-2xl">
            <p className="text-xs uppercase tracking-[0.3em] text-amber-300">
              Game Over
            </p>
            <h1 className="mt-2 text-3xl font-bold">
              {room?.players.find((player) => player.id === winnerId)?.name ??
                "Winner"}{" "}
              wins
            </h1>
            <button
              type="button"
              onClick={leaveGame}
              className="mt-6 rounded-lg border border-white/20 px-5 py-2 font-semibold hover:bg-white/10"
            >
              Leave
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
