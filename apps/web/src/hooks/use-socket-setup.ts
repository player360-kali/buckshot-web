import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type {
  GameActionResultPayload,
  GameEndPayload,
  GameRoundStartedPayload,
  GameSecretPayload,
  GameStateSyncPayload,
  RoomConfigUpdatedPayload,
  RoomHostChangedPayload,
  RoomPlayerJoinedPayload,
  RoomPlayerLeftPayload,
  RoomReadyChangedPayload,
  RoomStatePayload,
  SessionResumedPayload,
} from "@buckshot/networking";
import { socket } from "@/lib/socket";
import { useGameStore } from "@/stores/game-store";
import { useRoomStore } from "@/stores/room-store";
import { useSessionStore } from "@/stores/session-store";

export function useSocketSetup(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const onConnect = () => {
      const { sessionToken } = useSessionStore.getState();
      if (!sessionToken) return;
      socket.emit("session:resume", { sessionToken }, (response) => {
        if (!response.ok) {
          useSessionStore.getState().clear();
          useRoomStore.getState().clear();
          useGameStore.setState({
            gameState: null,
            room: null,
            playerId: null,
            secretEvents: [],
          });
          navigate("/");
          return;
        }
        const session = useSessionStore.getState();
        session.setSession({
          playerId: response.data.playerId,
          roomId: response.data.roomId,
          sessionToken: session.sessionToken ?? "",
          name: session.name ?? "",
          pin: session.pin ?? "",
          isHost: response.data.isHost,
        });
        navigate(useGameStore.getState().gameState ? "/game" : "/");
      });
    };
    const onRoomState = (payload: RoomStatePayload) => {
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
      useGameStore.getState().setRoom(payload.room);
      useGameStore.getState().setPlayerId(payload.you.playerId);
      if (payload.gameState)
        useGameStore.getState().setGameState(payload.gameState);
      useSessionStore.getState().setIsHost(payload.you.isHost);
      if (payload.gameState) navigate("/game");
      else navigate("/");
    };
    const onPlayerJoined = (payload: RoomPlayerJoinedPayload) => {
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
    };
    const onPlayerLeft = (payload: RoomPlayerLeftPayload) => {
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
    };
    const onHostChanged = (payload: RoomHostChangedPayload) => {
      useRoomStore.getState().setRoom(payload.room);
      useSessionStore
        .getState()
        .setIsHost(payload.newHostId === useSessionStore.getState().playerId);
    };
    const onConfigUpdated = (payload: RoomConfigUpdatedPayload) => {
      useRoomStore.getState().setRoom(payload.room);
      useGameStore.getState().setRoom(payload.room);
    };
    const onReadyChanged = (payload: RoomReadyChangedPayload) => {
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
    };
    const onRoundStarted = (payload: GameRoundStartedPayload) => {
      useGameStore.getState().setGameState(payload.state);
      useGameStore.getState().setRoom(payload.room);
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
      navigate("/game");
    };
    const onActionResult = (payload: GameActionResultPayload) => {
      useGameStore.getState().setGameState(payload.state);
      useGameStore.getState().setRoom(payload.room);
      useRoomStore.getState().setRoom(payload.room);
    };
    const onSecret = (payload: GameSecretPayload) => {
      payload.events.forEach((event) =>
        useGameStore.getState().addSecret(event),
      );
    };
    const onStateSync = (payload: GameStateSyncPayload) => {
      useGameStore.getState().setGameState(payload.state);
      useGameStore.getState().setRoom(payload.room);
      useGameStore.getState().setPlayerId(payload.you.playerId);
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
      useSessionStore.getState().setIsHost(payload.you.isHost);
      navigate("/game");
    };
    const onGameEnd = (payload: GameEndPayload) => {
      useGameStore.getState().setGameState(payload.state);
      useGameStore.getState().setRoom(payload.room);
      useRoomStore.getState().setRoom(payload.room);
      navigate("/game");
    };
    const onSessionResumed = (payload: SessionResumedPayload) => {
      useGameStore.getState().setGameState(payload.state);
      useGameStore.getState().setRoom(payload.room);
      useGameStore.getState().setPlayerId(payload.you.playerId);
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setReadyPlayerIds(payload.readyPlayerIds);
      useSessionStore.getState().setIsHost(payload.you.isHost);
      navigate("/game");
    };
    const onSessionKicked = () => {
      useSessionStore.getState().clear();
      useRoomStore.getState().clear();
      useGameStore.setState({
        gameState: null,
        room: null,
        playerId: null,
        secretEvents: [],
      });
      navigate("/");
    };
    const onError = (payload: { code: string; message: string }) => {
      console.error(`Socket error ${payload.code}: ${payload.message}`);
    };

    socket.on("connect", onConnect);
    socket.on("room:state", onRoomState);
    socket.on("room:player_joined", onPlayerJoined);
    socket.on("room:player_left", onPlayerLeft);
    socket.on("room:host_changed", onHostChanged);
    socket.on("room:config_updated", onConfigUpdated);
    socket.on("room:ready_changed", onReadyChanged);
    socket.on("game:round_started", onRoundStarted);
    socket.on("game:action_result", onActionResult);
    socket.on("game:secret", onSecret);
    socket.on("game:state_sync", onStateSync);
    socket.on("game:end", onGameEnd);
    socket.on("session:resumed", onSessionResumed);
    socket.on("session:kicked", onSessionKicked);
    socket.on("error", onError);
    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("room:state", onRoomState);
      socket.off("room:player_joined", onPlayerJoined);
      socket.off("room:player_left", onPlayerLeft);
      socket.off("room:host_changed", onHostChanged);
      socket.off("room:config_updated", onConfigUpdated);
      socket.off("room:ready_changed", onReadyChanged);
      socket.off("game:round_started", onRoundStarted);
      socket.off("game:action_result", onActionResult);
      socket.off("game:secret", onSecret);
      socket.off("game:state_sync", onStateSync);
      socket.off("game:end", onGameEnd);
      socket.off("session:resumed", onSessionResumed);
      socket.off("session:kicked", onSessionKicked);
      socket.off("error", onError);
    };
  }, [navigate]);
}
