import { useEffect } from "react";
import { useGLTF } from "@react-three/drei";

export function usePreloadModels(paths: readonly string[]): void {
  useEffect(() => {
    for (const p of paths) useGLTF.preload(p);
  }, [paths]);
}
