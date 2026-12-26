/**
 * The exact numbers that Babylon.js 9.40.0 gives for these inputs, to the last bit. When a sum changes its
 * order, one of these can fail, and the same seed gives another game.
 */
import { describe, expect, it } from 'vite-plus/test'
import { Quaternion, Vector3 } from '../../../src/index.js'

const a = new Vector3(0.1, -0.7, 0.3)
const b = new Vector3(-0.9, 0.2, 0.6)
const p = new Quaternion(0.1, 0.2, -0.3, 0.9)
const q = new Quaternion(-0.4, 0.5, 0.6, 0.7)

describe('to the last bit', () => {
  it('Vector3', () => {
    expect(Vector3.Dot(a, b)).toBe(-0.04999999999999999)
    expect(Vector3.Cross(a, b)).toEqual(new Vector3(-0.48, -0.33, -0.61))
    expect(a.length()).toBe(0.7681145747868608)
    expect(a.normalizeToNew()).toEqual(
      new Vector3(0.13018891098082386, -0.9113223768657669, 0.3905667329424716)
    )
    expect(a.clone().normalize()).toEqual(a.normalizeToNew())
    expect(a.applyRotationQuaternion(p)).toEqual(
      new Vector3(-0.24200000000000002, -0.7, 0.18599999999999997)
    )
  })

  it('Quaternion', () => {
    expect(Quaternion.RotationAxis(b, 1.1)).toEqual(
      new Quaternion(
        -0.427653187306903,
        0.09503404162375623,
        0.2851021248712686,
        0.8525245220595057
      )
    )
    expect(Quaternion.RotationYawPitchRoll(0.4, -1.3, 2.2)).toEqual(
      new Quaternion(
        -0.12808720797167375,
        0.6003351552759809,
        0.7498702200441449,
        0.24675093026112538
      )
    )
    expect(p.multiply(q)).toEqual(
      new Quaternion(-0.020000000000000073, 0.65, 0.4600000000000001, 0.75)
    )
    expect(q.clone().normalize()).toEqual(
      new Quaternion(
        -0.3563483225498992,
        0.44543540318737396,
        0.5345224838248487,
        0.6236095644623235
      )
    )
  })
})
