import { useState } from "react";
import { socket } from "@/lib/socket";
import { useGameStore } from "@/stores/game-store";
import { useRoomStore } from "@/stores/room-store";
import { useSessionStore } from "@/stores/session-store";

export default function LobbyPage() {
  const room = useRoomStore((state) => state.room);
  const readyPlayerIds = useRoomStore((state) => state.readyPlayerIds);
  const setRoom = useRoomStore((state) => state.setRoom);
  const setReadyPlayerIds = useRoomStore((state) => state.setReadyPlayerIds);
  const playerId = useSessionStore((state) => state.playerId);
  const sessionToken = useSessionStore((state) => state.sessionToken);
  const playerName = useSessionStore((state) => state.name);
  const setSession = useSessionStore((state) => state.setSession);
  const clearSession = useSessionStore((state) => state.clear);
  const [name, setName] = useState(playerName ?? "Player");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clearLocalRoom = () => {
    clearSession();
    useRoomStore.getState().clear();
    useGameStore.setState({
      gameState: null,
      room: null,
      playerId: null,
      secretEvents: [],
    });
  };

  const createRoom = () => {
    setError(null);
    setBusy(true);
    socket.emit("room:create", { name: name.trim() }, (response) => {
      setBusy(false);
      if (!response.ok) {
        setError(response.error);
        return;
      }
      const result = response.data;
      setSession({
        playerId: result.playerId,
        roomId: result.roomId,
        sessionToken: result.sessionToken,
        name: name.trim(),
        pin: result.pin,
        isHost: true,
      });
      setRoom(result.room);
      setReadyPlayerIds([]);
      useGameStore.getState().setRoom(result.room);
      useGameStore.getState().setPlayerId(result.playerId);
    });
  };

  const joinRoom = () => {
    setError(null);
    setBusy(true);
    socket.emit("room:join", { name: name.trim(), pin }, (response) => {
      setBusy(false);
      if (!response.ok) {
        setError(response.error);
        return;
      }
      const result = response.data;
      setSession({
        playerId: result.playerId,
        roomId: result.roomId,
        sessionToken: result.sessionToken,
        name: name.trim(),
        pin: result.room.pin,
        isHost: false,
      });
      setRoom(result.room);
      setReadyPlayerIds([]);
      useGameStore.getState().setRoom(result.room);
      useGameStore.getState().setPlayerId(result.playerId);
      if (result.gameState)
        useGameStore.getState().setGameState(result.gameState);
    });
  };

  const leaveRoom = () => {
    socket.emit("room:leave", () => clearLocalRoom());
  };

  if (!sessionToken || !room) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
        <section className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl sm:p-8">
          <div className="mb-6 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Multiplayer
            </p>
            <h1 className="mt-2 font-heading text-3xl">Buckshot Web Edition</h1>
          </div>
          {sessionToken && !room && (
            <p className="mb-4 rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
              Reconnecting to your room…
            </p>
          )}
          <label className="mb-4 block text-sm">
            <span className="mb-1.5 block text-muted-foreground">Name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 20))}
              maxLength={20}
              required
              className="w-full rounded-md border border-input bg-background px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
              placeholder="Your name"
            />
          </label>
          <button
            type="button"
            disabled={!name.trim() || busy}
            onClick={createRoom}
            className="w-full rounded-md bg-primary px-4 py-2.5 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Please wait…" : "Create Room"}
          </button>
          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          <label className="mb-3 block text-sm">
            <span className="mb-1.5 block text-muted-foreground">Room PIN</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              maxLength={6}
              className="w-full rounded-md border border-input bg-background px-3 py-2 tracking-[0.35em] outline-none focus:ring-2 focus:ring-ring"
              placeholder="000000"
            />
          </label>
          <button
            type="button"
            disabled={!name.trim() || pin.length !== 6 || busy}
            onClick={joinRoom}
            className="w-full rounded-md border border-border bg-secondary px-4 py-2.5 font-semibold text-secondary-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            Join Room
          </button>
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-red-200"
            >
              {error}
            </p>
          )}
        </section>
      </main>
    );
  }

  if (room.phase !== "lobby") {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4 text-foreground">
        <section className="rounded-lg border border-border bg-card px-8 py-10 text-center shadow-xl">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Room {room.pin}
          </p>
          <h1 className="mt-3 font-heading text-3xl">Game starting…</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Connecting to the table
          </p>
        </section>
      </main>
    );
  }

  const isHost = room.hostId === playerId;
  const amReady = playerId !== null && readyPlayerIds.includes(playerId);

  const toggleReady = () => {
    socket.emit("room:ready", { ready: !amReady }, (response) => {
      if (!response.ok) setError(response.error);
    });
  };

  const startGame = () => {
    setError(null);
    socket.emit("room:start", (response) => {
      if (!response.ok) setError(response.error);
    });
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 text-foreground">
      <section className="w-full max-w-xl rounded-lg border border-border bg-card p-5 shadow-2xl sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Waiting for players
            </p>
            <h1 className="mt-1 font-heading text-3xl">Room {room.pin}</h1>
          </div>
          <div className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
            {room.players.length}/{room.config.maxPlayers} players
          </div>
        </header>

        <ul className="my-5 space-y-2">
          {room.players.map((player) => {
            const ready = readyPlayerIds.includes(player.id);
            return (
              <li
                key={player.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-background/70 px-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium">{player.name}</span>
                  {room.hostId === player.id && (
                    <span className="rounded bg-amber-400/15 px-2 py-0.5 text-xs text-amber-200">
                      Host
                    </span>
                  )}
                  {player.id === playerId && (
                    <span className="text-xs text-muted-foreground">you</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  {!player.isConnected ? (
                    <span className="text-red-300">disconnected</span>
                  ) : ready ? (
                    <span className="text-emerald-300">✓ Ready</span>
                  ) : (
                    <span className="text-muted-foreground">Not ready</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-red-200"
          >
            {error}
          </p>
        )}
        <footer className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={leaveRoom}
            className="rounded-md border border-border px-4 py-2 text-sm hover:bg-accent"
          >
            Leave
          </button>
          {isHost ? (
            <button
              type="button"
              disabled={room.players.length < 2}
              onClick={startGame}
              className="rounded-md bg-primary px-5 py-2 font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Start Game
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleReady}
              className="rounded-md bg-secondary px-5 py-2 font-semibold text-secondary-foreground hover:bg-accent"
            >
              {amReady ? "Cancel Ready" : "Ready"}
            </button>
          )}
        </footer>
      </section>
    </main>
  );
}
