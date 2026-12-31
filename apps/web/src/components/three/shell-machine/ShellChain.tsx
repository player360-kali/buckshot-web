import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Euler, Quaternion, Vector3, type Group } from "three";
import type { ShellType } from "@buckshot/types";
import { Model } from "../Model";
import { MODELS } from "@/lib/three/models";
import { useShellTime } from "./context";
import {
  CHAIN_SPACING,
  SEGMENT_COUNT,
  SEG0_OPEN_RAW_X,
  SEG0_OPEN_RAW_Y,
  SEG0_OPEN_X,
  SEG0_OPEN_Y,
  SEG0_RAW_X,
  SEG0_RAW_Y,
  SEG0_ROT_T,
  SEG0_ROT_X,
  SEG0_T,
  sampleNum,
  sampleNumFromZero,
  MIDDLE_ROT,
} from "./tracks";
import { Shell } from "../Shell";

const HINGE_AXIS_LOCAL = new Vector3(0, 1, 0);
const SHELL_ROTATION: [number, number, number] = [Math.PI / 2, 0, 0];

export interface ShellChainProps {
  /** 10 ta shell turi — 0=first, 1..8=middle, 9=last. Kam bo'lsa — 'blank' bilan to'ldiriladi. */
  shellTypes: readonly ShellType[];
}

export function ShellChain({ shellTypes }: ShellChainProps) {
  const time = useShellTime();
  const segRefs = useRef<(Group | null)[]>([]);
  const previewShellTypes = useMemo(
    () =>
      [...shellTypes].sort((a, b) => {
        if (a === b) return 0;
        return a === "live" ? -1 : 1;
      }),
    [shellTypes],
  );

  const { closedOrientation, hingeRotation } = useMemo(
    () => ({
      closedOrientation: new Quaternion().setFromEuler(
        new Euler(Math.PI / 2, -Math.PI / 2, 0, "XYZ"),
      ),
      hingeRotation: new Quaternion(),
    }),
    [],
  );

  useFrame(() => {
    const t = time.current;

    const seg0 = segRefs.current[0];
    if (seg0) {
      const hingeAngle = sampleNum(SEG0_ROT_T, SEG0_ROT_X, t);
      seg0.quaternion
        .copy(closedOrientation)
        .multiply(hingeRotation.setFromAxisAngle(HINGE_AXIS_LOCAL, hingeAngle));

      const rawX = sampleNum(SEG0_T, SEG0_RAW_X, t);
      const rawY = sampleNum(SEG0_T, SEG0_RAW_Y, t);
      seg0.position.set(
        SEG0_OPEN_X + (rawX - SEG0_OPEN_RAW_X),
        SEG0_OPEN_Y + (rawY - SEG0_OPEN_RAW_Y),
        0.03,
      );
    }

    for (let i = 1; i <= 8; i++) {
      const wagon = segRefs.current[i];
      if (!wagon) continue;
      const track = MIDDLE_ROT[i - 1]!;
      wagon.rotation.set(0, sampleNumFromZero(track.times, track.vals, t), 0);
    }
  });

  const typeAt = (i: number): ShellType => previewShellTypes[i] ?? "blank";

  const renderSegment = (i: number): ReactNode => {
    const isFirst = i === 0;
    const isLast = i === SEGMENT_COUNT - 1;
    const isMiddle = !isFirst && !isLast;

    const initialPos: [number, number, number] = isFirst
      ? [
          SEG0_OPEN_X + (SEG0_RAW_X[0]! - SEG0_OPEN_RAW_X),
          SEG0_OPEN_Y + (SEG0_RAW_Y[0]! - SEG0_OPEN_RAW_Y),
          0,
        ]
      : [CHAIN_SPACING, 0, 0];

    return (
      <group
        key={`wagon-${i}`}
        ref={(element) => {
          segRefs.current[i] = element;
        }}
        position={initialPos}
        rotation={isFirst ? [Math.PI / 2, -Math.PI / 2, 0] : [0, 0, 0]}
      >
        {isFirst && (
          <group rotation={SHELL_ROTATION}>
            <Model path={MODELS.shellSequenceFirst} />
            <Shell type={typeAt(0)} />
          </group>
        )}

        {isMiddle && (
          <group rotation={SHELL_ROTATION}>
            <Shell type={typeAt(i)} />
            <Model path={MODELS.shellSequenceMiddle} />
            <Model
              path={MODELS.shellSequenceConnector}
              position={[-0.24, 0, -0.025]}
            />
          </group>
        )}

        {isLast && (
          <group rotation={SHELL_ROTATION}>
            <Model
              path={MODELS.shellSequenceConnector}
              position={[-0.2, 0, -0.025]}
            />
            <Model path={MODELS.shellSequenceLast} />
            <Shell type={typeAt(9)} />
          </group>
        )}

        {i < SEGMENT_COUNT - 1 && renderSegment(i + 1)}
      </group>
    );
  };

  return <group position={[0, 0.55, 0]}>{renderSegment(0)}</group>;
}
