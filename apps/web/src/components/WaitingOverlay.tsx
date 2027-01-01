import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import type { PlayerId, Room } from "@buckshot/types";
import { socket } from "@/lib/socket";
import { usePresenceStore, type Waiting } from "@/stores/presence-store";

/** Rendered inside <Suspense>: mounts only once the scene assets are loaded. */
export function SceneReady() {
  // Models have their own <Suspense>, so also wait until the loader goes quiet.
  const busy = useProgress((s) => s.active);
  useEffect(() => {
    if (busy) return;
    const timer = window.setTimeout(() => usePresenceStore.setState({ sceneReady: true }), 500);
    return () => window.clearTimeout(timer);
  }, [busy]);
  useEffect(() => () => usePresenceStore.setState({ sceneReady: false }), []);
  return null;
}

const KICK_DELAY_MS = { loading: 60_000, disconnected: 30_000 } as const;

const kick = (targetPlayerId: PlayerId) =>
  socket.emit("game:kick", { targetPlayerId }, () => undefined);

export function WaitingOverlay({ room, playerId }: { room: Room; playerId: PlayerId | null }) {
  const waiting = usePresenceStore((s) => s.waiting);
  const sceneReady = usePresenceStore((s) => s.sceneReady);
  const progress = useProgress((s) => s.progress);
  const [now, setNow] = useState(Date.now);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const isHost = room.hostId === playerId;

  // Tell the server we are loaded, also again after a reconnect.
  useEffect(() => {
    if (sceneReady && waiting?.some((w) => w.playerId === playerId && w.reason === "loading")) {
      socket.emit("game:loaded");
    }
  }, [sceneReady, waiting, playerId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? "?";
  const alive = room.players.filter((p) => p.hp > 0);
  const askAt = (w: Waiting) => Math.max(w.kickAt, snoozed[w.playerId] ?? 0);

  if (!waiting?.length) {
    if (!isHost) return null;
    return (
      <div className="absolute bottom-3 left-3 z-20 flex gap-2">
        {alive
          .filter((p) => p.id !== playerId)
          .map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => window.confirm(`Kick ${p.name}?`) && kick(p.id)}
              className="rounded border border-white/20 bg-black/70 px-2 py-1 text-xs"
            >
              Kick {p.name}
            </button>
          ))}
      </div>
    );
  }

  const due = isHost ? waiting.find((w) => w.playerId !== playerId && now >= askAt(w)) : undefined;

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/80 text-center">
      <div className="space-y-3">
        <h2 className="text-2xl font-bold">
          Waiting for players {alive.length - waiting.length}/{alive.length}
        </h2>
        {!sceneReady && <p>Loading {Math.round(progress)}%</p>}
        {waiting.map((w) => (
          <p key={w.playerId} className="text-sm text-white/60">
            {name(w.playerId)}: {w.reason}
            {now < askAt(w) ? ` (${Math.ceil((askAt(w) - now) / 1000)}s)` : ""}
          </p>
        ))}
        {due && (
          <div role="alertdialog" className="rounded-xl border border-red-400/40 bg-red-950 p-4">
            <p>Kick {name(due.playerId)}?</p>
            <button type="button" className="m-2 rounded border px-3 py-1" onClick={() => kick(due.playerId)}>
              Kick
            </button>
            <button
              type="button"
              className="m-2 rounded border px-3 py-1"
              onClick={() =>
                setSnoozed((s) => ({ ...s, [due.playerId]: Date.now() + KICK_DELAY_MS[due.reason] }))
              }
            >
              Keep waiting
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
