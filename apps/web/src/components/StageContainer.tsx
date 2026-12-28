import { useEffect, useState, type ReactNode } from "react";

export interface StageContainerProps {
  children: ReactNode;
  aspectRatio?: number;
}

const DEFAULT_ASPECT = 16 / 9;

export function StageContainer({
  children,
  aspectRatio = DEFAULT_ASPECT,
}: StageContainerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [orientation, setOrientation] = useState<"landscape" | "portrait">(
    window.innerWidth >= window.innerHeight ? "landscape" : "portrait",
  );

  useEffect(() => {
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const handleOrient = () =>
      setOrientation(
        window.innerWidth >= window.innerHeight ? "landscape" : "portrait",
      );

    document.addEventListener("fullscreenchange", handleFs);
    window.addEventListener("resize", handleOrient);
    window.addEventListener("orientationchange", handleOrient);
    return () => {
      document.removeEventListener("fullscreenchange", handleFs);
      window.removeEventListener("resize", handleOrient);
      window.removeEventListener("orientationchange", handleOrient);
    };
  }, []);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      // Try to lock to landscape on mobile (best-effort — not all browsers support)
      try {
        const orient = (
          screen as Screen & {
            orientation?: { lock?: (o: string) => Promise<void> };
          }
        ).orientation;
        await orient?.lock?.("landscape");
      } catch {
        // ignore — orientation lock not supported
      }
    } catch {
      // ignore — fullscreen not supported or rejected
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black"
      style={{
        height: "100dvh", // dynamic viewport — survives browser chrome
        width: "100vw",
      }}
    >
      <div
        className="relative overflow-hidden bg-black"
        style={{
          aspectRatio: String(aspectRatio),
          maxWidth: "100%",
          maxHeight: "100%",
          // Compute actual size: whichever of width/height is limiting
          width: `min(100%, calc(100dvh * ${aspectRatio}))`,
        }}
      >
        {children}
      </div>

      {!isFullscreen && (
        <button
          type="button"
          onClick={enterFullscreen}
          className="absolute right-3 top-3 z-50 rounded-lg border border-white/20 bg-black/70 px-3 py-2 text-xs font-medium text-white backdrop-blur hover:bg-white/10"
        >
          Fullscreen
        </button>
      )}

      {isFullscreen && orientation === "portrait" && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/85 p-6 text-center text-white">
          <div className="max-w-sm">
            <div className="text-2xl">↻</div>
            <h2 className="mt-2 text-lg font-bold">Rotate your device</h2>
            <p className="mt-1 text-sm text-white/70">
              Landscape mode is recommended for the best experience.
            </p>
          </div>
        </div>
      )}

      {isFullscreen && (
        <button
          type="button"
          onClick={exitFullscreen}
          className="absolute right-3 top-3 z-50 rounded-lg border border-white/20 bg-black/40 px-2 py-1 text-[10px] text-white/70 hover:bg-white/10"
        >
          Exit
        </button>
      )}
    </div>
  );
}
