import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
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
import { useSessionStore } from "@/stores/session-store";

function Sequencer() {
  useAnimationSequencer();
  return null;
}

const TARGETED_ITEMS: readonly ItemType[] = [
  "handcuffs",
  "jammer",
  "adrenaline",
];

function itemLabel(type: ItemType): string {
  return type.replaceAll("_", " ");
}

function PlayerHealth({
  player,
  current,
}: {
  player: Player;
  current: boolean;
}) {
  const bars = Array.from(
    { length: Math.max(player.maxHp, 5) },
    (_, index) => index < player.hp,
  );
  return (
    <div
      className={`rounded-xl border p-3 ${current ? "border-amber-300 bg-amber-400/10" : "border-white/10 bg-black/40"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">
          {player.name}
          {player.isConnected ? "" : " · offline"}
        </span>
        <span className="text-xs text-white/60">
          {player.hp}/{player.maxHp} HP
        </span>
      </div>
      <div
        className="mt-2 flex gap-1"
        aria-label={`${player.hp} of ${player.maxHp} HP`}
      >
        {bars.map((active, index) => (
          <span
            key={index}
            className={`h-2 flex-1 rounded ${active ? "bg-red-500" : "bg-white/15"}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function GamePage() {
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
  const secretEvents = useGameStore((state) => state.secretEvents);
  const [selectedTargetId, setSelectedTargetId] = useState<PlayerId | "">("");
  const [selectedTargetItemId, setSelectedTargetItemId] = useState<
    Item["id"] | ""
  >("");
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [winnerId, setWinnerId] = useState<PlayerId | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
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
    };
    const onSecret = (payload: GameSecretPayload) =>
      payload.events.forEach(addSecret);
    const onGameEnd = (payload: GameEndPayload) => {
      setGameState(payload.state);
      setRoom(payload.room);
      setWinnerId(payload.winnerId);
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
  const canAct = isMyTurn && gameState?.phase === "playing";

  const sendAction = (action: TurnAction) => {
    setLastError(null);
    socket.emit(
      "game:action",
      { actionId: crypto.randomUUID(), action },
      (response) => {
        if (!response.ok) setLastError(response.error);
      },
    );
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
          <GameSceneContent povSeat={mySeat} players={scenePlayers} />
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
    </main>
  );
}
