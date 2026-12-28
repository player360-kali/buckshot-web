import { useGLTF } from "@react-three/drei";
import { useEffect } from "react";
import { measureObject, type ModelBounds } from "@/lib/three/measure";

export interface MeasureModelProps {
  path: string;
  onMeasured: (bounds: ModelBounds) => void;
}

export function MeasureModel({ path, onMeasured }: MeasureModelProps) {
  const { scene } = useGLTF(path);
  useEffect(() => {
    onMeasured(measureObject(scene));
  }, [scene, path, onMeasured]);
  return null;
}
