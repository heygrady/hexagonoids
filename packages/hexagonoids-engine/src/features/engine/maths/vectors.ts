/**
 * The vectors and rotations of the game: only what the engine and its callers use.
 *
 * They began as a copy of Babylon.js 9.40.0, and every sum and product is still in the same order. So the same
 * seed and the same keys still give the same game, to the last bit. Do not tidy the expressions: `a + b + c`
 * and `c + b + a` can differ in the last bit, and after a minute that is another game.
 *
 * The fields are written with `declare`. Without it the compiled class sets each field twice, and a tick
 * takes 22% longer.
 */

/** A point, a direction or an axis with a speed. Y points up. */
export class Vector3 {
  declare x: number
  declare y: number
  declare z: number

  constructor(x = 0, y = 0, z = 0) {
    this.x = x
    this.y = y
    this.z = z
  }

  static Zero(): Vector3 {
    return new Vector3(0, 0, 0)
  }

  static Up(): Vector3 {
    return new Vector3(0, 1, 0)
  }

  static Right(): Vector3 {
    return new Vector3(1, 0, 0)
  }

  static Forward(): Vector3 {
    return new Vector3(0, 0, 1)
  }

  static Dot(a: Vector3, b: Vector3): number {
    return a.x * b.x + a.y * b.y + a.z * b.z
  }

  static Cross(a: Vector3, b: Vector3): Vector3 {
    return new Vector3(
      a.y * b.z - a.z * b.y,
      a.z * b.x - a.x * b.z,
      a.x * b.y - a.y * b.x
    )
  }

  clone(): Vector3 {
    return new Vector3(this.x, this.y, this.z)
  }

  equals(other: Vector3): boolean {
    return this.x === other.x && this.y === other.y && this.z === other.z
  }

  lengthSquared(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z
  }

  length(): number {
    return Math.sqrt(this.lengthSquared())
  }

  scale(factor: number): Vector3 {
    return new Vector3(this.x * factor, this.y * factor, this.z * factor)
  }

  scaleInPlace(factor: number): this {
    this.x *= factor
    this.y *= factor
    this.z *= factor
    return this
  }

  addInPlace(other: Vector3): this {
    this.x += other.x
    this.y += other.y
    this.z += other.z
    return this
  }

  subtract(other: Vector3): Vector3 {
    return new Vector3(this.x - other.x, this.y - other.y, this.z - other.z)
  }

  /** Make the length 1. A vector without a length stays as it is. */
  normalize(): this {
    const length = this.length()
    if (length === 0 || length === 1) return this
    return this.scaleInPlace(1 / length)
  }

  normalizeToNew(): Vector3 {
    const length = this.length()
    if (length === 0 || length === 1) return this.clone()
    return this.scale(1 / length)
  }

  /** This vector, turned by `q`. */
  applyRotationQuaternion(q: Quaternion): Vector3 {
    const { x: vx, y: vy, z: vz } = this
    const { x: qx, y: qy, z: qz, w: qw } = q
    const tx = 2 * (qy * vz - qz * vy)
    const ty = 2 * (qz * vx - qx * vz)
    const tz = 2 * (qx * vy - qy * vx)
    return new Vector3(
      vx + qw * tx + qy * tz - qz * ty,
      vy + qw * ty + qz * tx - qx * tz,
      vz + qw * tz + qx * ty - qy * tx
    )
  }
}

/** A rotation. For a thing on the globe, it turns the top of the globe to the place where the thing is. */
export class Quaternion {
  declare x: number
  declare y: number
  declare z: number
  declare w: number

  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x
    this.y = y
    this.z = z
    this.w = w
  }

  static Identity(): Quaternion {
    return new Quaternion(0, 0, 0, 1)
  }

  static RotationAxis(axis: Vector3, angle: number): Quaternion {
    const w = Math.cos(angle / 2)
    const sinByLength = Math.sin(angle / 2) / axis.length()
    return new Quaternion(
      axis.x * sinByLength,
      axis.y * sinByLength,
      axis.z * sinByLength,
      w
    )
  }

  /** Roll about z first, then pitch about x, then yaw about y. */
  static RotationYawPitchRoll(
    yaw: number,
    pitch: number,
    roll: number
  ): Quaternion {
    const halfRoll = roll * 0.5
    const halfPitch = pitch * 0.5
    const halfYaw = yaw * 0.5
    const sinRoll = Math.sin(halfRoll)
    const cosRoll = Math.cos(halfRoll)
    const sinPitch = Math.sin(halfPitch)
    const cosPitch = Math.cos(halfPitch)
    const sinYaw = Math.sin(halfYaw)
    const cosYaw = Math.cos(halfYaw)
    return new Quaternion(
      cosYaw * sinPitch * cosRoll + sinYaw * cosPitch * sinRoll,
      sinYaw * cosPitch * cosRoll - cosYaw * sinPitch * sinRoll,
      cosYaw * cosPitch * sinRoll - sinYaw * sinPitch * cosRoll,
      cosYaw * cosPitch * cosRoll + sinYaw * sinPitch * sinRoll
    )
  }

  clone(): Quaternion {
    return new Quaternion(this.x, this.y, this.z, this.w)
  }

  /** The rotation that turns by `q` first and by this one after it. */
  multiply(q: Quaternion): Quaternion {
    return new Quaternion(
      this.x * q.w + this.y * q.z - this.z * q.y + this.w * q.x,
      -this.x * q.z + this.y * q.w + this.z * q.x + this.w * q.y,
      this.x * q.y - this.y * q.x + this.z * q.w + this.w * q.z,
      -this.x * q.x - this.y * q.y - this.z * q.z + this.w * q.w
    )
  }

  length(): number {
    return Math.sqrt(
      this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w
    )
  }

  normalize(): this {
    const length = this.length()
    if (length === 0 || length === 1) return this
    const factor = 1 / length
    this.x *= factor
    this.y *= factor
    this.z *= factor
    this.w *= factor
    return this
  }
}
