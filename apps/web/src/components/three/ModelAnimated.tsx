// ModelAnimated.tsx — to'liq versiya
import { useGLTF, useAnimations } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import type { Object3D } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    console.error("Animated model failed:", error);
  }

  override render(): ReactNode {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface ModelAnimatedProps {
  path: string;
  clipName: string | null;
  fallback?: ReactNode;
  /** Klonlangan scene tayyor bo'lgach chaqiriladi (rotator topish uchun). */
  onLoad?: (scene: Object3D) => void;
}

function ModelAnimatedInner({
  path,
  clipName,
  onLoad,
}: {
  path: string;
  clipName: string | null;
  onLoad?: ((scene: Object3D) => void) | undefined;
}) {
  const { scene, animations } = useGLTF(path);
  const cloned = useMemo<Object3D>(() => clone(scene), [scene]);
  const { actions } = useAnimations(animations, cloned);

  useEffect(() => {
    onLoad?.(cloned);
  }, [cloned, onLoad]);

  useEffect(() => {
    if (!clipName) return;
    const action = actions[clipName];
    if (!action) {
      console.warn(
        `Clip "${clipName}" not found. Available:`,
        Object.keys(actions),
      );
      return;
    }
    action.reset().play();
    return () => {
      action.stop();
    };
  }, [clipName, actions]);

  return <primitive object={cloned} />;
}

export function ModelAnimated({
  path,
  clipName,
  fallback = null,
  onLoad,
}: ModelAnimatedProps) {
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <ModelAnimatedInner path={path} clipName={clipName} onLoad={onLoad} />
      </Suspense>
    </ModelErrorBoundary>
  );
}
