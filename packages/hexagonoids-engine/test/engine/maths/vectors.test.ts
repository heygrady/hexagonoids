import { describe, expect, it } from 'vite-plus/test'
import { Quaternion, Vector3 } from '../../../src/index.js'

const QUARTER = Math.PI / 2

const near = ({ x, y, z }: Vector3) => {
  const [nearX, nearY, nearZ] = [x, y, z].map((n) => expect.closeTo(n, 12))
  return { x: nearX, y: nearY, z: nearZ }
}

describe('Quaternion', () => {
  it('turns to the right around the axis that points up', () => {
    const turn = Quaternion.RotationAxis(Vector3.Up(), QUARTER)
    const ahead = Vector3.Forward().applyRotationQuaternion(turn)
    expect(ahead).toEqual(near(Vector3.Right()))
  })

  it('takes an axis of any length', () => {
    const long = Quaternion.RotationAxis(new Vector3(0, 7, 0), QUARTER)
    const ahead = Vector3.Forward().applyRotationQuaternion(long)
    expect(ahead).toEqual(near(Vector3.Right()))
  })

  it('multiplies so that the second rotation comes first', () => {
    const turn = Quaternion.RotationAxis(Vector3.Up(), 0.4)
    const tip = Quaternion.RotationAxis(Vector3.Right(), -1.3)
    const point = new Vector3(0.1, -0.7, 0.3)
    const inSteps = point
      .applyRotationQuaternion(tip)
      .applyRotationQuaternion(turn)
    expect(point.applyRotationQuaternion(turn.multiply(tip))).toEqual(
      near(inSteps)
    )
  })

  it('rolls first, then pitches, then yaws', () => {
    const yaw = Quaternion.RotationAxis(Vector3.Up(), 0.4)
    const pitch = Quaternion.RotationAxis(Vector3.Right(), -1.3)
    const roll = Quaternion.RotationAxis(Vector3.Forward(), 2.2)
    const point = new Vector3(0.1, -0.7, 0.3)
    const inSteps = point
      .applyRotationQuaternion(roll)
      .applyRotationQuaternion(pitch)
      .applyRotationQuaternion(yaw)
    const atOnce = Quaternion.RotationYawPitchRoll(0.4, -1.3, 2.2)
    expect(point.applyRotationQuaternion(atOnce)).toEqual(near(inSteps))
  })
})

describe('Vector3', () => {
  it('stays as it is when it has no length to divide by', () => {
    expect(Vector3.Zero().normalize()).toEqual(Vector3.Zero())
    expect(Vector3.Zero().normalizeToNew()).toEqual(Vector3.Zero())
  })

  it('changes itself only in the functions that say so', () => {
    const vector = new Vector3(1, 2, 3)
    const other = new Vector3(4, 5, 6)
    vector.scale(2)
    vector.subtract(other)
    vector.normalizeToNew()
    vector.applyRotationQuaternion(new Quaternion(1, 0, 0, 0))
    vector.clone().scaleInPlace(9)
    expect(vector).toEqual(new Vector3(1, 2, 3))

    expect(vector.addInPlace(other)).toBe(vector)
    expect(vector.scaleInPlace(2)).toBe(vector)
    expect(vector).toEqual(new Vector3(10, 14, 18))
    expect(vector.normalize()).toBe(vector)
    expect(vector.length()).toBeCloseTo(1, 12)
  })
})
