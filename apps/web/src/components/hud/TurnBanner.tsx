interface Props {
  round: number | undefined;
  canAct: boolean;
  currentName: string | undefined;
}

export function TurnBanner({ round, canAct, currentName }: Props) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div className="rounded-xl border border-white/10 bg-black/65 px-5 py-2 text-center shadow-lg backdrop-blur">
        <div className="text-xs uppercase tracking-[0.2em] text-white/50">
          Round {round ?? "—"}
        </div>
        <div className="font-semibold">
          {canAct
            ? "Your turn"
            : `Waiting for ${currentName ?? "the game"}`}
        </div>
      </div>
    </header>
  );
}
