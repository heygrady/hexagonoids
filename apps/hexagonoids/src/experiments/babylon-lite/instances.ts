/**
 * EXPERIMENT, to be removed. Where things are, written straight from engine state into the arrays
 * that the graphics card reads. There is no tree of nodes.
 */

export interface Rotation {
  x: number
  y: number
  z: number
  w: number
}

/** A list of matrices for one shape. The array is made once and filled again every frame. */
export interface Instances {
  matrices: Float32Array
  capacity: number
  count: number
}

export function createInstances(capacity: number): Instances {
  return { matrices: new Float32Array(capacity * 16), capacity, count: 0 }
}

/**
 * Add one thing to a list: turned by `yaw`, sized by `scale`, moved to `(x, y, z)`, and then carried
 * round the globe by `q`. A thing on the ground is at `(0, RADIUS, 0)`.
 */
export function addInstance(
  list: Instances,
  q: Rotation,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number
): void {
  if (list.count === list.capacity) return
  const m = list.matrices
  const o = list.count++ * 16

  // The three columns of the rotation that q makes.
  const xx = 1 - 2 * (q.y * q.y + q.z * q.z)
  const xy = 2 * (q.x * q.y + q.w * q.z)
  const xz = 2 * (q.x * q.z - q.w * q.y)
  const yx = 2 * (q.x * q.y - q.w * q.z)
  const yy = 1 - 2 * (q.x * q.x + q.z * q.z)
  const yz = 2 * (q.y * q.z + q.w * q.x)
  const zx = 2 * (q.x * q.z + q.w * q.y)
  const zy = 2 * (q.y * q.z - q.w * q.x)
  const zz = 1 - 2 * (q.x * q.x + q.y * q.y)

  const cos = Math.cos(yaw) * scale
  const sin = Math.sin(yaw) * scale
  m[o] = xx * cos - zx * sin
  m[o + 1] = xy * cos - zy * sin
  m[o + 2] = xz * cos - zz * sin
  m[o + 3] = 0
  m[o + 4] = yx * scale
  m[o + 5] = yy * scale
  m[o + 6] = yz * scale
  m[o + 7] = 0
  m[o + 8] = xx * sin + zx * cos
  m[o + 9] = xy * sin + zy * cos
  m[o + 10] = xz * sin + zz * cos
  m[o + 11] = 0
  m[o + 12] = xx * x + yx * y + zx * z
  m[o + 13] = xy * x + yy * y + zy * z
  m[o + 14] = xz * x + yz * y + zz * z
  m[o + 15] = 1
}
