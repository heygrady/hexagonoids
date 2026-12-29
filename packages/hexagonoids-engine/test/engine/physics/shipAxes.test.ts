import { describe, expect, it } from 'vite-plus/test'
import { unitPointToQuaternion } from '../../../src/features/engine/physics/latLng.js'
import { getShipAxes } from '../../../src/features/engine/physics/shipAxes.js'

const POINTS = [
  { x: 0, y: 1, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: 0.6, y: 0.64, z: 0.48 },
] as const

describe('getShipAxes', () => {
  it('returns an orthonormal right-handed frame at unit-sphere points', () => {
    for (const pt of POINTS) {
      const len = Math.hypot(pt.x, pt.y, pt.z)
      const x = pt.x / len
      const y = pt.y / len
      const z = pt.z / len
      const orientation = unitPointToQuaternion(x, y, z)
      const axes = getShipAxes({ orientation, yaw: 0.35 })

      const fLen = Math.hypot(axes.forwardX, axes.forwardY, axes.forwardZ)
      const rLen = Math.hypot(axes.rightX, axes.rightY, axes.rightZ)
      expect(fLen).toBeCloseTo(1, 6)
      expect(rLen).toBeCloseTo(1, 6)

      const fDotR =
        axes.forwardX * axes.rightX +
        axes.forwardY * axes.rightY +
        axes.forwardZ * axes.rightZ
      const fDotUp = axes.forwardX * x + axes.forwardY * y + axes.forwardZ * z
      const rDotUp = axes.rightX * x + axes.rightY * y + axes.rightZ * z
      expect(fDotR).toBeCloseTo(0, 6)
      expect(fDotUp).toBeCloseTo(0, 6)
      expect(rDotUp).toBeCloseTo(0, 6)
    }
  })

  it('rotates forward onto right after a quarter turn right', () => {
    const orientation = unitPointToQuaternion(0, 1, 0)
    const a = getShipAxes({ orientation, yaw: 0 })
    const b = getShipAxes({ orientation, yaw: Math.PI / 2 })
    expect(b.forwardX).toBeCloseTo(a.rightX, 6)
    expect(b.forwardY).toBeCloseTo(a.rightY, 6)
    expect(b.forwardZ).toBeCloseTo(a.rightZ, 6)
  })
})
