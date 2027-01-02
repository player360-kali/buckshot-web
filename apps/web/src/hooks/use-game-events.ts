import { seatForPlayerIndex, type SeatId } from "@/lib/three/layout";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { PlayerId } from "@buckshot/types";
import type {
  GameActionResultPayload,
  GameEndPayload,
  GameRoundStartedPayload,
  GameSecretPayload,
  GameStateSyncPayload,
  RoomStatePayload,
} from "@buckshot/networking";
import type { ItemAnimationState } from "@/components/three/GameSceneContent";
import { playSound, preloadAudio } from "@/lib/audio";
import { GAME_SOUNDS } from "@/lib/game-sounds";
import {
  buildItemAnimations,
  mergeItemAnimations,
} from "@/lib/item-animations";
import { socket } from "@/lib/socket";
import { mapEventsToSteps } from "@/lib/three/animations/mapping";
import { useAnimationQueue } from "@/stores/animation-queue";
import { useGameStore } from "@/stores/game-store";
import { useSessionStore } from "@/stores/session-store";

/** How long the next event waits for an item animation. Tune to taste. */
const ITEM_ANIMATION_MS = 1500;

export type ShotgunMode = "on-table" | "pov";

export interface ShotAim {
  actorSeat: SeatId;
  targetSeat: SeatId;
  /** The gun has been pushed up to the target. */
  lunge: boolean;
}

/** Time to turn the gun onto the target before it fires. */
const SHOT_AIM_MS = 450;
/** Time to push the gun up to the target. */
const SHOT_LUNGE_MS = 300;
/** How long a player who was hit stays under the table. */
const HIT_MS = 1400;
/** Time the gun stays on the target after firing. */
const SHOT_HOLD_MS = 500;

interface GameEventOptions {
  playerId: PlayerId | null;
  setShotgunMode: (mode: ShotgunMode) => void;
  setItemAnimations: Dispatch<SetStateAction<ItemAnimationState[]>>;
  setLastError: (error: string) => void;
  flashHit: (opacity: number, durationMs: number) => void;
}

export function useGameEvents({
  playerId,
  setShotgunMode,
  setItemAnimations,
  setLastError,
  flashHit,
}: GameEventOptions) {
  const setGameState = useGameStore((state) => state.setGameState);
  const setRoom = useGameStore((state) => state.setRoom);
  const setPlayerId = useGameStore((state) => state.setPlayerId);
  const addSecret = useGameStore((state) => state.addSecret);
  const clearSecret = useGameStore((state) => state.clearSecret);
  const play = useAnimationQueue((state) => state.play);
  const sessionToken = useSessionStore((state) => state.sessionToken);
  // Server events are applied one at a time, each after the previous animation.
  const eventChain = useRef(Promise.resolve());
  const [isAnimating, setIsAnimating] = useState(false);
  const [winnerId, setWinnerId] = useState<PlayerId | null>(null);
  const [shotgunFiring, setShotgunFiring] = useState(false);
  /** Who is shooting whom, while the shot plays out. */
  const [shot, setShot] = useState<ShotAim | null>(null);
  const [hitSeat, setHitSeat] = useState<SeatId | null>(null);
  const [remoteAim, setRemoteAim] = useState<{
    playerId: PlayerId;
    seat: SeatId | null;
  } | null>(null);
  const shotgunResetTimerRef = useRef<number | null>(null);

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
      // Turn the gun onto the target first, so everyone sees who is shot at.
      const shotEvent = payload.publicEvents.find(
        (event) => event.type === "shot",
      );
      if (shotEvent) {
        const players = payload.room.players;
        const seatOf = (id: unknown) => {
          const index = players.findIndex((player) => player.id === id);
          return index < 0 ? null : seatForPlayerIndex(index, players.length);
        };
        const actorSeat = seatOf(shotEvent.data.actorPlayerId);
        const targetSeat = seatOf(shotEvent.data.targetPlayerId);
        if (actorSeat && targetSeat) {
          if (shotEvent.data.actorPlayerId === playerId) setShotgunMode("pov");
          const wait = (ms: number) =>
            new Promise((resolve) => window.setTimeout(resolve, ms));
          setRemoteAim(null);
          setShot({ actorSeat, targetSeat, lunge: false });
          await wait(SHOT_AIM_MS);
          setShot({ actorSeat, targetSeat, lunge: true });
          await wait(SHOT_LUNGE_MS);
          if (shotEvent.data.shellType === "live") {
            setHitSeat(targetSeat);
            window.setTimeout(() => setHitSeat(null), HIT_MS);
          }
        }
      }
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
        // Keep the pre-shot state until the gun is done with its target.
        isShot ? 200 + SHOT_HOLD_MS : 0,
      );

      if (previousRoom) {
        const animations = buildItemAnimations(previousRoom, payload);
        if (animations.length > 0) {
          setItemAnimations((current) =>
            mergeItemAnimations(current, animations),
          );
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
            shotgunResetTimerRef.current = window.setTimeout(() => {
              setShot(null);
              if (actorValue === playerId) setShotgunMode("on-table");
            }, SHOT_HOLD_MS);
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

    const onAim = (payload: { playerId: PlayerId; seat: string | null }) =>
      setRemoteAim({
        playerId: payload.playerId,
        seat: payload.seat as SeatId | null,
      });

    socket.on("game:aim", onAim);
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
      socket.off("game:aim", onAim);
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

  useEffect(
    () => () => {
      if (shotgunResetTimerRef.current !== null)
        window.clearTimeout(shotgunResetTimerRef.current);
    },
    [],
  );

  return {
    isAnimating,
    winnerId,
    shotgunFiring,
    shot,
    hitSeat,
    remoteAim,
  };
}
