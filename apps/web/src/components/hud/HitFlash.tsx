export function HitFlash({ opacity, transitionMs }: { opacity: number; transitionMs: number }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 transition-opacity"
      style={{
        opacity,
        transitionDuration: `${transitionMs}ms`,
        boxShadow: `inset 0 0 120px 40px rgba(180,0,0,${opacity >= 0.5 ? 0.8 : 0.35})`,
      }}
    />
  );
}
