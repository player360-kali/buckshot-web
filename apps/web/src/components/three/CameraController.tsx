import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera as ThreePerspectiveCamera, Vector3 } from "three";
import type { CameraView, CameraState } from "@/lib/three/cameras";
import { cameraStateFor } from "@/lib/three/cameras";
import type { SeatId } from "@/lib/three/layout";

const DEFAULT_DURATION_MS = 600;
// Was 0.008 → 0.005 (37% reduction per user)
const FREE_LOOK_SENSITIVITY = 0.0008;

export interface CameraControllerProps {
  view: CameraView;
  povSeat?: SeatId;
  duration?: number;
  /** Lowers the whole view, e.g. when the player is hit. */
  sink?: number;
}

interface InternalState {
  currentPos: Vector3;
  currentTarget: Vector3;
  currentFov: number;
  startPos: Vector3;
  startTarget: Vector3;
  startFov: number;
  endPos: Vector3;
  endTarget: Vector3;
  endFov: number;
  elapsed: number;
  transitioning: boolean;
  initialized: boolean;
}

export function CameraController({
  view,
  povSeat,
  duration = DEFAULT_DURATION_MS,
  sink = 0,
}: CameraControllerProps) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);

  const [yawOffset, setYawOffset] = useState(0);
  const dragRef = useRef({ active: false, lastX: 0 });
  const lastBaseRef = useRef<CameraState | null>(null);

  const canFreeLook = view.kind === "focusPlayer";

  const baseTarget: CameraState = useMemo(() => {
    const state = cameraStateFor(view, povSeat);
    if (!sink) return state;
    const [px, py, pz] = state.position;
    const [tx, ty, tz] = state.target;
    return {
      ...state,
      position: [px, py - sink, pz],
      target: [tx, ty - sink, tz],
    };
  }, [view, povSeat, sink]);

  // Free-look effective target: rotate the gaze direction around camera
  // along Y-axis only. Camera position stays fixed; no pitch change.
  const effectiveTarget: CameraState = useMemo(() => {
    if (!canFreeLook || yawOffset === 0) return baseTarget;

    const [px, , pz] = baseTarget.position;
    const [, ty, tz] = baseTarget.target;
    const tx = baseTarget.target[0];

    const dx = tx - px;
    const dz = tz - pz;

    const cosY = Math.cos(yawOffset);
    const sinY = Math.sin(yawOffset);

    const newDx = dx * cosY - dz * sinY;
    const newDz = dx * sinY + dz * cosY;

    return {
      position: baseTarget.position,
      target: [px + newDx, ty, pz + newDz],
      fov: baseTarget.fov,
    };
  }, [baseTarget, yawOffset, canFreeLook]);

  // Right-click drag → yaw. No clamp (360° free rotation).
  useEffect(() => {
    if (!canFreeLook) return;
    const el = gl.domElement;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
        e.preventDefault();
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        dragRef.current.active = false;
        // Release → snap back to base focus view
        setYawOffset(0);
      }
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      dragRef.current.lastX = e.clientX;

      // FPS-style: drag right → look right. No clamp — full 360°.
      setYawOffset((prev) => prev - dx * FREE_LOOK_SENSITIVITY);
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onBlur = () => {
      dragRef.current.active = false;
      setYawOffset(0);
    };

    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("blur", onBlur);
    el.addEventListener("contextmenu", onContextMenu);

    return () => {
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("blur", onBlur);
      el.removeEventListener("contextmenu", onContextMenu);
    };
  }, [canFreeLook, gl]);

  const stateRef = useRef<InternalState>({
    currentPos: new Vector3(),
    currentTarget: new Vector3(),
    currentFov: 55,
    startPos: new Vector3(),
    startTarget: new Vector3(),
    startFov: 55,
    endPos: new Vector3(),
    endTarget: new Vector3(),
    endFov: 55,
    elapsed: 0,
    transitioning: false,
    initialized: false,
  });

  // Initial snap — no animation on mount
  useLayoutEffect(() => {
    const s = stateRef.current;
    if (s.initialized) return;
    if (!(camera instanceof ThreePerspectiveCamera)) return;

    s.currentPos.set(...effectiveTarget.position);
    s.currentTarget.set(...effectiveTarget.target);
    s.currentFov = effectiveTarget.fov;
    s.endPos.copy(s.currentPos);
    s.endTarget.copy(s.currentTarget);
    s.endFov = s.currentFov;
    s.initialized = true;

    camera.position.copy(s.currentPos);
    camera.lookAt(s.currentTarget);
    camera.fov = s.currentFov;
    camera.updateProjectionMatrix();
  }, [camera, effectiveTarget]);

  useEffect(() => {
    const s = stateRef.current;
    if (!s.initialized) return;
    if (!(camera instanceof ThreePerspectiveCamera)) return;

    const wasNull = lastBaseRef.current === null;
    const baseChanged = !wasNull && lastBaseRef.current !== baseTarget;
    lastBaseRef.current = baseTarget;

    if (wasNull) return; // first render after init — no-op

    if (baseChanged) {
      // View changed → smooth transition to baseTarget, reset free-look
      setYawOffset(0);
      dragRef.current.active = false;

      s.startPos.copy(s.currentPos);
      s.startTarget.copy(s.currentTarget);
      s.startFov = s.currentFov;
      s.endPos.set(...baseTarget.position);
      s.endTarget.set(...baseTarget.target);
      s.endFov = baseTarget.fov;
      s.elapsed = 0;
      s.transitioning = true;
    } else if (canFreeLook) {
      if (dragRef.current.active) {
        // Active free-look → snap instantly (avoids lerp wobble on Y).
        s.currentPos.set(...effectiveTarget.position);
        s.currentTarget.set(...effectiveTarget.target);
        s.currentFov = effectiveTarget.fov;
        s.endPos.copy(s.currentPos);
        s.endTarget.copy(s.currentTarget);
        s.endFov = s.currentFov;
        s.transitioning = false;

        camera.position.copy(s.currentPos);
        camera.lookAt(s.currentTarget);
        camera.fov = s.currentFov;
        camera.updateProjectionMatrix();
      } else {
        // Release / yaw reset → smooth transition back to base
        s.startPos.copy(s.currentPos);
        s.startTarget.copy(s.currentTarget);
        s.startFov = s.currentFov;
        s.endPos.set(...effectiveTarget.position);
        s.endTarget.set(...effectiveTarget.target);
        s.endFov = effectiveTarget.fov;
        s.elapsed = 0;
        s.transitioning = true;
      }
    }
  }, [baseTarget, effectiveTarget, camera, canFreeLook]);

  useFrame((_, delta) => {
    const s = stateRef.current;
    if (!s.initialized) return;
    if (!(camera instanceof ThreePerspectiveCamera)) return;
    if (!s.transitioning) return;

    s.elapsed += delta * 1000;
    const p = duration <= 0 ? 1 : Math.min(s.elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);

    s.currentPos.lerpVectors(s.startPos, s.endPos, eased);
    s.currentTarget.lerpVectors(s.startTarget, s.endTarget, eased);
    s.currentFov = s.startFov + (s.endFov - s.startFov) * eased;

    camera.position.copy(s.currentPos);
    camera.lookAt(s.currentTarget);
    camera.fov = s.currentFov;
    camera.updateProjectionMatrix();

    if (p >= 1) s.transitioning = false;
  });

  return null;
}
