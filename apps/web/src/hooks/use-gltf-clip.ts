import { useAnimations } from "@react-three/drei";
import { useEffect } from "react";
import type { RefObject } from "react";
import type { AnimationClip, Group } from "three";

export function useGltfClip(
  animations: AnimationClip[],
  rootRef: RefObject<Group | null>,
  clipName: string | null,
): void {
  const { actions } = useAnimations(animations, rootRef);

  useEffect(() => {
    if (!clipName) return;
    const action = actions[clipName];
    if (!action) return;
    action.reset().play();
    return () => {
      action.stop();
    };
  }, [clipName, actions]);
}
