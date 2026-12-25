/** EXPERIMENT, to be removed with `src/experiments/babylon-lite`. */

import '@babylonjs/core/Meshes/instancedMesh'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it, vi } from 'vite-plus/test'

import { verifyShipRockCollision } from '../../src/components/hexagonoids/collision/verifyShipRockCollision'
import { ROCK_LARGE_SCALE } from '../../src/components/hexagonoids/constants'
import { createRockNodePool } from '../../src/components/hexagonoids/engine/rockNodePool'
import { createShipNodePool } from '../../src/components/hexagonoids/engine/shipNodePool'
import { outlinesTouch } from '../../src/experiments/babylon-lite/collision'
import { createFrame } from '../../src/experiments/babylon-lite/game'
import { createInstances } from '../../src/experiments/babylon-lite/instances'
import { Quaternion } from '../../src/experiments/babylon-lite/maths'
import {
  ROCK_1,
  ROCK_2,
  ROCK_3,
  ROCK_4,
} from '../../src/experiments/babylon-lite/outlines'
import {
  DIGITS,
  type ListName,
  SHAPES,
} from '../../src/experiments/babylon-lite/shapes'

describe('Babylon Lite experiment', () => {
  it('works out a whole game of pictures without a graphics card', () => {
    const frame = createFrame(1280, 720)
    const lists = Object.fromEntries(
      Object.keys(SHAPES).map((name) => [name, createInstances(64)])
    ) as Record<ListName, ReturnType<typeof createInstances>>
    const digits = DIGITS.map(() => createInstances(16))
    const cells = {
      matrices: new Float32Array(1024 * 16),
      colors: new Float32Array(1024 * 4),
      count: 0,
    }

    frame.restart()
    for (let i = 0; i < 1200; i++) {
      const inputs = {
        left: i % 90 < 20,
        right: false,
        thrust: i % 60 < 30,
        fire: true,
      }
      frame.step(inputs, 1000 / 60)
      frame.write({ lists, digits, cells })
      for (const list of [...Object.values(lists), ...digits]) {
        const used = list.matrices.subarray(0, list.count * 16)
        expect(used.every(Number.isFinite)).toBe(true)
      }
      // The ship and the lives that are left, or the pieces of a ship.
      expect(lists.ship.count + lists.segment0.count).toBeGreaterThan(0)
      expect(cells.count).toBeGreaterThan(0)
    }
    expect(frame.state.players.size).toBe(1)
  })

  it('says the same as the mesh test about a ship and a rock', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const ship = createShipNodePool(scene).acquire()
    const outlines = [ROCK_1, ROCK_2, ROCK_3, ROCK_4]
    let touching = 0

    for (const [shape, outline] of outlines.entries()) {
      const random = vi.spyOn(Math, 'random').mockReturnValue(shape / 4)
      const rock = createRockNodePool(scene).acquire()
      random.mockRestore()
      rock.rockNode.scaling.setAll(ROCK_LARGE_SCALE)

      for (let i = 0; i < 1500; i++) {
        const at = Quaternion.RotationYawPitchRoll(i * 1.7, i * 0.31, i * 0.77)
        // Turn, go up to two rocks' width away, and turn again.
        const near = at
          .multiply(Quaternion.RotationYawPitchRoll(i * 2.3, 0, 0))
          .multiply(Quaternion.RotationYawPitchRoll(0, (i % 100) / 500, 0))
          .multiply(Quaternion.RotationYawPitchRoll(i * 0.9, 0, 0))
        const yaw = i * 0.53
        ship.originNode.rotationQuaternion?.copyFromFloats(
          at.x,
          at.y,
          at.z,
          at.w
        )
        ship.orientationNode.rotationQuaternion?.copyFromFloats(
          0,
          Math.sin(yaw / 2),
          0,
          Math.cos(yaw / 2)
        )
        rock.originNode.rotationQuaternion?.copyFromFloats(
          near.x,
          near.y,
          near.z,
          near.w
        )
        ship.shipNode.computeWorldMatrix(true)
        rock.rockNode.computeWorldMatrix(true)
        const today = verifyShipRockCollision(
          { originNode: ship.originNode, visualNode: ship.shipNode },
          { originNode: rock.originNode, visualNode: rock.rockNode }
        )
        const plain = outlinesTouch(
          { orientation: at, yaw },
          { orientation: near },
          outline,
          ROCK_LARGE_SCALE
        )
        expect(plain, `shape ${shape}, place ${i}`).toBe(today)
        if (today) touching++
      }
    }
    // Both answers have to come up often, or this shows nothing.
    expect(touching).toBeGreaterThan(1000)
    expect(touching).toBeLessThan(5000)
    scene.dispose()
    engine.dispose()
  })
})
