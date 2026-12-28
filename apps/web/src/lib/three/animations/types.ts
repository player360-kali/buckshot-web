export type Vec3 = [number, number, number];

export interface Pose {
  position: Vec3;
  rotation: Vec3;
}

export interface AnimationStep {
  id: string;
  name: string;
  duration: number;
}
