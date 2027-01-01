export function GameOver({ winnerName, onLeave }: { winnerName: string; onLeave: () => void }) {
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-black/75 p-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-2xl border border-amber-300/30 bg-neutral-950 p-7 text-center shadow-2xl">
        <p className="text-xs uppercase tracking-[0.3em] text-amber-300">
          Game Over
        </p>
        <h1 className="mt-2 text-3xl font-bold">
          {winnerName}{" "}
          wins
        </h1>
        <button
          type="button"
          onClick={onLeave}
          className="mt-6 rounded-lg border border-white/20 px-5 py-2 font-semibold hover:bg-white/10"
        >
          Leave
        </button>
      </section>
    </div>
  );
}
