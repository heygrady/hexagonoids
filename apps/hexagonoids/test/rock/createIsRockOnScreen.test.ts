import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { createGame, startPlayer } from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import {
  CAMERA_RADIUS,
  RADIUS,
  ROCK_LARGE_SCALE,
} from '../../src/components/hexagonoids/constants'
import { createIsRockOnScreen } from '../../src/components/hexagonoids/rock/createIsRockOnScreen'
import { toBabylon } from '../helpers/toBabylon'

const PLAYER_ID = 'p1'
/** The corner of a rock that is farthest from its middle. */
const ROCK_REACH = Math.hypot(4, 2) * ROCK_LARGE_SCALE

let engine: NullEngine

afterEach(() => {
  engine.dispose()
})

/** The game's camera: above a point of the globe, looking down at its centre. */
const createCamera = (renderWidth: number, renderHeight: number) => {
  engine = new NullEngine({
    renderWidth,
    renderHeight,
    textureSize: 256,
    deterministicLockstep: false,
    lockstepMaxSteps: 1,
  })
  const scene = new Scene(engine)
  const camera = new FreeCamera(
    'camera',
    new Vector3(0, CAMERA_RADIUS, 0),
    scene
  )
  camera.setTarget(Vector3.Zero())
  scene.activeCamera = camera
  const origin = new TransformNode('origin', scene)
  origin.rotationQuaternion = Quaternion.Identity()
  camera.parent = origin
  scene.render()

  /** Whether any part of a rock's circle is inside the picture, and not behind the globe. */
  const seesRock = (x: number, y: number, z: number) => {
    const middle = new Vector3(x, y, z)
    const right = Vector3.Cross(
      Math.abs(y) < 0.9 ? Vector3.Up() : Vector3.Right(),
      middle
    ).normalize()
    const ahead = Vector3.Cross(middle, right)
    scene.render()
    const view = camera.getTransformationMatrix()
    return Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).some(
      (t) => {
        const corner = middle
          .scale(RADIUS)
          .addInPlace(right.scale(Math.cos(t) * ROCK_REACH))
          .addInPlace(ahead.scale(Math.sin(t) * ROCK_REACH))
        const picture = Vector3.TransformCoordinates(corner, view)
        const inFront = Vector3.Dot(middle, camera.globalPosition) > RADIUS
        return inFront && Math.abs(picture.x) <= 1 && Math.abs(picture.y) <= 1
      }
    )
  }
  return { scene, origin, seesRock }
}

describe('createIsRockOnScreen', () => {
  it.each([
    ['a wide window', 1280, 720],
    ['a very wide window', 1720, 720],
    ['a tall window', 720, 1280],
  ])('keeps the first rocks out of view in %s', (_name, width, height) => {
    const { scene, origin, seesRock } = createCamera(width, height)
    const isRockOnScreen = createIsRockOnScreen(scene)

    for (let i = 0; i < 60; i++) {
      const { state, rng, tick } = createGame({ seed: `view-${i}` })
      startPlayer(state, PLAYER_ID, rng)
      const [ship] = state.ships.values()
      if (ship == null) throw new Error('no ship')
      // The camera hangs behind the ship by up to 18 degrees, turned any way round.
      const behind = Quaternion.RotationYawPitchRoll(i, (i % 7) * 0.05, 0)
      const turned = Quaternion.RotationAxis(Vector3.Up(), i * 2.4)
      origin.rotationQuaternion = toBabylon(ship.orientation)
        .multiply(behind)
        .multiply(turned)

      tick({}, 1000 / 60, { isRockOnScreen })
      expect(state.rocks.size).toBeGreaterThan(0)
      for (const { x, y, z } of state.rocks.values()) {
        expect(seesRock(x, y, z)).toBe(false)
      }
    }
  })
})
