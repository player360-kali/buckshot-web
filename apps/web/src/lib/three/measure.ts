import type { Object3D } from "three";
import { Box3, Vector3 } from "three";

export interface ModelBounds {
  size: [number, number, number];
  center: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
}

export function measureObject(object: Object3D): ModelBounds {
  const box = new Box3().setFromObject(object);
  const size = new Vector3();
  const center = new Vector3();
  box.getSize(size);
  box.getCenter(center);
  return {
    size: [size.x, size.y, size.z],
    center: [center.x, center.y, center.z],
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };
}
