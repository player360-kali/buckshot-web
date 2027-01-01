import { useGameStore } from "@/stores/game-store";

export function SecretPanel() {
  const secretEvents = useGameStore((state) => state.secretEvents);
  const clearSecret = useGameStore((state) => state.clearSecret);
  if (secretEvents.length === 0) return null;
  return (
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
  );
}
