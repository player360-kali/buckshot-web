import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/** Yaw of the model inside the Shotgun component when it follows an anchor. */
export const MODEL_YAW = -(Math.PI / 4) * 3;

const inverseModelYaw = new Quaternion()
  .setFromEuler(new Euler(0, MODEL_YAW, 0))
  .invert();

/**
 * Anchor rotation that points the muzzle along `muzzle` with the gun's top
 * toward `up`. On the model the muzzle is -X and the top is -Z.
 */
export function gunQuaternion(muzzle: Vector3, up: Vector3): Quaternion {
  const x = muzzle.clone().normalize().negate();
  const z = up.clone().addScaledVector(x, -up.dot(x)).normalize().negate();
  const y = new Vector3().crossVectors(z, x);
  return new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
    .multiply(inverseModelYaw);
}
