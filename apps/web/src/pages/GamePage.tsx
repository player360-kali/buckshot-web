import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  Item,
  ItemType,
  Player,
  PlayerId,
  TurnAction,
} from "@buckshot/types";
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
  type ScenePlayer,
} from "@/components/three/GameSceneContent";
import { useAnimationSequencer } from "@/hooks/use-animation-sequencer";
import { playSound, preloadAudio } from "@/lib/audio";
import { mapEventsToSteps } from "@/lib/three/animations/mapping";
import {
  SEATS,
  CAMERA_TARGET,
  seatForPlayerIndex,
  type SeatId,
} from "@/lib/three/layout";
import { socket } from "@/lib/socket";
import { useAnimationQueue } from "@/stores/animation-queue";
import { useGameStore } from "@/stores/game-store";
import { useRoomStore } from "@/stores/room-store";
import { useSessionStore } from "@/stores/session-store";
import { uuid } from "@/lib/uuid";

function Sequencer() {
  useAnimationSequencer();
  return null;
}

const TARGETED_ITEMS: readonly ItemType[] = ["jammer", "adrenaline"];

const GAME_SOUNDS = {
  liveShot: "/audio/temp gunshot_live.wav",
  blankShot: "/audio/temp gunshot_blank.wav",
  rack: "/audio/rack shotgun.ogg",
  healthDown: "/audio/health counter reduce health.ogg",
  winner: "/audio/winner.ogg",
} as const;

function itemLabel(type: ItemType): string {
  return type.replaceAll("_", " ");
}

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
  const [selectedTargetId, setSelectedTargetId] = useState<PlayerId | "">("");
  const [selectedTargetItemId, setSelectedTargetItemId] = useState<
    Item["id"] | ""
  >("");
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [winnerId, setWinnerId] = useState<PlayerId | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    preloadAudio(Object.values(GAME_SOUNDS));
    if (playerId) setPlayerId(playerId);

    const onRoomState = (payload: RoomStatePayload) => {
      setRoom(payload.room);
      if (payload.gameState) setGameState(payload.gameState);
      setPlayerId(payload.you.playerId);
    };
    const onRoundStarted = (payload: GameRoundStartedPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      setWinnerId(null);
    };
    const onActionResult = (payload: GameActionResultPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      play(mapEventsToSteps(payload.publicEvents));
      for (const event of payload.publicEvents) {
        if (event.type === "shot") {
          playSound(
            event.data.shellType === "live"
              ? GAME_SOUNDS.liveShot
              : GAME_SOUNDS.blankShot,
          );
        } else if (
          event.type === "hp_changed" &&
          typeof event.data.delta === "number" &&
          event.data.delta < 0
        ) {
          playSound(GAME_SOUNDS.healthDown);
        } else if (event.type === "shell_ejected") {
          playSound(GAME_SOUNDS.rack);
        }
      }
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

    socket.on("room:state", onRoomState);
    socket.on("game:round_started", onRoundStarted);
    socket.on("game:action_result", onActionResult);
    socket.on("game:secret", onSecret);
    socket.on("game:end", onGameEnd);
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
      socket.off("game:round_started", onRoundStarted);
      socket.off("game:action_result", onActionResult);
      socket.off("game:secret", onSecret);
      socket.off("game:end", onGameEnd);
      socket.off("game:state_sync", onStateSync);
    };
  }, [
    addSecret,
    play,
    playerId,
    sessionToken,
    setGameState,
    setPlayerId,
    setRoom,
  ]);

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

  const scenePlayers: ScenePlayer[] = useMemo(() => {
    if (!room || !gameState) return [];
    const count = room.players.length;
    return room.players.map((p, i) => ({
      seat: seatForPlayerIndex(i, count),
      hp: p.hp,
      maxHp: p.maxHp,
      isCurrent: p.id === gameState.turn.currentPlayerId,
    }));
  }, [room, gameState]);

  const currentPlayer = room?.players.find(
    (player) => player.id === gameState?.turn.currentPlayerId,
  );
  const me = room?.players.find((player) => player.id === playerId);
  const aliveOpponents = useMemo(
    () =>
      room?.players.filter(
        (player) => player.id !== playerId && player.hp > 0,
      ) ?? [],
    [playerId, room?.players],
  );
  const isMyTurn = Boolean(
    gameState && playerId && gameState.turn.currentPlayerId === playerId,
  );
  const targetPlayerId =
    aliveOpponents.find((player) => player.id === selectedTargetId)?.id ??
    aliveOpponents[0]?.id;
  const targetPlayer = aliveOpponents.find(
    (player) => player.id === targetPlayerId,
  );
  const canAct = isSending && isMyTurn && gameState?.phase === "playing";

  const sendAction = (action: TurnAction) => {
    if (isSending) return; // ← guard
    setIsSending(true);
    setLastError(null);
    socket.emit("game:action", { actionId: uuid(), action }, (response) => {
      setIsSending(false); // ← reset
      if (!response.ok) setLastError(response.error);
    });
  };

  const useItem = (item: Item) => {
    if (TARGETED_ITEMS.includes(item.type)) {
      setSelectedItem(item);
      setSelectedTargetItemId("");
      if (!selectedTargetId && aliveOpponents[0])
        setSelectedTargetId(aliveOpponents[0].id);
      return;
    }
    sendAction({ type: "use_item", itemId: item.id, itemType: item.type });
  };

  const confirmItem = () => {
    if (!selectedItem || !targetPlayerId) return;
    if (selectedItem.type === "adrenaline" && !selectedTargetItemId) return;
    sendAction({
      type: "use_item",
      itemId: selectedItem.id,
      itemType: selectedItem.type,
      targetPlayerId,
      ...(selectedItem.type === "adrenaline" && selectedTargetItemId
        ? { targetItemId: selectedTargetItemId }
        : {}),
    });
    setSelectedItem(null);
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
      navigate("/");
    });
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#080706] text-white">
      <Canvas>
        <PerspectiveCamera
          makeDefault
          position={SEATS[mySeat].position}
          fov={55}
        />
        <color attach="background" args={["#0a0807"]} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[5, 10, 5]} intensity={1.2} />
        <Suspense fallback={null}>
          <GameSceneContent
            povSeat={mySeat}
            players={scenePlayers}
            currentSeat={currentSeat}
            turnDirection={gameState?.turn.direction === -1 ? "ccw" : "cw"}
            hasWin={winnerId !== null}
            shellTypes={
              gameState?.round.shells.map((shell) => shell.type) ?? []
            }
          />
        </Suspense>
        <Sequencer />
        <OrbitControls
          target={CAMERA_TARGET}
          enablePan={false}
          enableZoom={false}
          minPolarAngle={Math.PI / 3.5}
          maxPolarAngle={Math.PI / 2.1}
        />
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

      <section className="absolute inset-x-3 bottom-3 z-10 flex flex-col items-stretch gap-3 sm:inset-x-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full rounded-xl border border-white/10 bg-black/65 p-3 shadow-lg backdrop-blur sm:max-w-[55%]">
          <div className="mb-2 text-xs uppercase tracking-[0.2em] text-white/50">
            Inventory {me ? `· ${me.name}` : ""}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {me?.inventory.length ? (
              me.inventory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canAct}
                  onClick={() => useItem(item)}
                  className="min-w-28 rounded-lg border border-amber-200/20 bg-amber-50/10 px-3 py-2 text-left text-sm capitalize hover:bg-amber-50/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {itemLabel(item.type)}
                </button>
              ))
            ) : (
              <span className="px-1 py-2 text-sm text-white/45">No items</span>
            )}
          </div>

          {selectedItem && canAct && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-sm">
              <span className="capitalize">
                Use {itemLabel(selectedItem.type)} on
              </span>
              <select
                aria-label="Item target"
                value={targetPlayerId ?? ""}
                onChange={(event) => {
                  setSelectedTargetId(event.target.value as PlayerId);
                  setSelectedTargetItemId("");
                }}
                className="rounded-lg border border-white/15 bg-neutral-900 px-2 py-1"
              >
                {aliveOpponents.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name}
                  </option>
                ))}
              </select>
              {selectedItem.type === "adrenaline" && targetPlayer && (
                <select
                  aria-label="Stolen item"
                  value={selectedTargetItemId}
                  onChange={(event) =>
                    setSelectedTargetItemId(event.target.value as Item["id"])
                  }
                  className="rounded-lg border border-white/15 bg-neutral-900 px-2 py-1"
                >
                  <option value="">Select item</option>
                  {targetPlayer.inventory.map((item) => (
                    <option key={item.id} value={item.id}>
                      {itemLabel(item.type)}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={
                  !targetPlayer ||
                  (selectedItem.type === "adrenaline" && !selectedTargetItemId)
                }
                onClick={confirmItem}
                className="rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-black disabled:opacity-40"
              >
                Use item
              </button>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg border border-white/15 px-3 py-1.5"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {canAct && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {aliveOpponents.length > 0 && (
              <select
                aria-label="Opponent target"
                value={targetPlayerId ?? ""}
                onChange={(event) =>
                  setSelectedTargetId(event.target.value as PlayerId)
                }
                className="rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-sm backdrop-blur"
              >
                {aliveOpponents.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => sendAction({ type: "shoot_self" })}
              className="rounded-xl border border-white/20 bg-black/75 px-4 py-3 font-semibold shadow-lg backdrop-blur hover:bg-white/10"
            >
              Shoot Self
            </button>
            <button
              type="button"
              disabled={!targetPlayerId}
              onClick={() =>
                targetPlayerId &&
                sendAction({ type: "shoot_opponent", targetPlayerId })
              }
              className="rounded-xl bg-red-700 px-4 py-3 font-semibold shadow-lg hover:bg-red-600 disabled:opacity-40"
            >
              Shoot Opponent
            </button>
          </div>
        )}
      </section>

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
